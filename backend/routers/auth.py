from datetime import datetime, timedelta, timezone
from email.message import EmailMessage
import logging
import secrets
import smtplib
from urllib.parse import quote

import asyncpg
import sqlalchemy as sa
import sqlalchemy as sa
from fastapi import APIRouter, HTTPException, Response
from starlette.concurrency import run_in_threadpool
from backend.core.config import conf
from backend.core.errors import ApiError
from backend.models import Guests
from backend.models.refresh_tokens import RefreshTokens
from backend.models.password_reset_tokens import PasswordResetTokens
from backend.middlewares.tokens import (
    hash_password, verify_password, create_access_token,
    new_refresh_token, hash_refresh_token)
from backend.routers.common import DB, User
from backend.schemas import (Register, Login, Profile, Token, RefreshRequest,
                             PasswordChange, PasswordResetRequest, PasswordReset)

router = APIRouter(prefix='/auth', tags=['auth'])
logger = logging.getLogger('hotel.auth')
# A real hash keeps unknown-account password checks on the same expensive path.
DUMMY_HASH = hash_password('unusable-dummy-login-password')
RESET_MESSAGE = 'If an account exists for this email, password reset instructions have been sent.'


def _expires():
    return datetime.now(timezone.utc) + timedelta(days=conf.refresh_token_days)


def _send_reset_email(address: str, reset_url: str) -> None:
    message = EmailMessage()
    message['Subject'] = 'Reset your Qonaq Hotel password'
    message['From'] = conf.smtp_from
    message['To'] = address
    message.set_content(
        f'Use this one-time link to reset your Qonaq Hotel password. It expires in 30 minutes.\n\n'
        f'{reset_url}\n\nIf you did not request this, you can ignore this email.')
    if conf.smtp_port == 465:
        with smtplib.SMTP_SSL(conf.smtp_host, conf.smtp_port, timeout=10) as smtp:
            if conf.smtp_user:
                smtp.login(conf.smtp_user, conf.smtp_password or '')
            smtp.send_message(message)
    else:
        with smtplib.SMTP(conf.smtp_host, conf.smtp_port, timeout=10) as smtp:
            smtp.starttls()
            if conf.smtp_user:
                smtp.login(conf.smtp_user, conf.smtp_password or '')
            smtp.send_message(message)


@router.post('/register', status_code=201, response_model=Profile)
async def register(body: Register, db: DB):
    encoded = await run_in_threadpool(hash_password, body.password)
    try:
        row = await db.fetch_one(Guests.insert().values(
            email=body.email, full_name=body.full_name, password_hash=encoded,
            role='guest').returning(*Guests.c))
    except asyncpg.UniqueViolationError:
        raise ApiError(409, 'email_taken', 'Email is already registered')
    return dict(row)


@router.post('/login', response_model=Token)
async def login(body: Login, db: DB):
    user = await db.fetch_one(sa.select(Guests).where(Guests.c.email == body.email))
    valid = await run_in_threadpool(verify_password, body.password, user['password_hash'] if user else DUMMY_HASH)
    if not user or not valid or not user['is_active']:
        raise HTTPException(401, 'Invalid credentials', headers={'WWW-Authenticate': 'Bearer'})
    raw, digest = new_refresh_token()
    await db.execute(RefreshTokens.insert().values(
        guest_id=user['id'], token_hash=digest, expires_at=_expires()))
    return Token(access_token=create_access_token(user['id']), refresh_token=raw)


@router.post('/refresh', response_model=Token)
async def refresh(body: RefreshRequest, db: DB):
    now = datetime.now(timezone.utc)
    user_id = None
    raw = None
    async with db.transaction():
        row = await db.fetch_one(sa.select(RefreshTokens).where(
            RefreshTokens.c.token_hash == hash_refresh_token(body.refresh_token)).with_for_update())
        if row is not None and row['revoked_at'] is not None:
            # A rotated token was used again: treat as theft and revoke every session.
            await db.execute(RefreshTokens.update().where(
                RefreshTokens.c.guest_id == row['guest_id'],
                RefreshTokens.c.revoked_at.is_(None)).values(revoked_at=now))
        elif row is not None and row['expires_at'] > now:
            user = await db.fetch_one(sa.select(Guests).where(Guests.c.id == row['guest_id']))
            if user is not None and user['is_active']:
                await db.execute(RefreshTokens.update().where(
                    RefreshTokens.c.id == row['id']).values(revoked_at=now))
                raw, digest = new_refresh_token()
                await db.execute(RefreshTokens.insert().values(
                    guest_id=user['id'], token_hash=digest, expires_at=_expires()))
                user_id = user['id']
    # Raise after the block, otherwise the revocation above would be rolled back.
    if user_id is None:
        raise HTTPException(401, 'Invalid refresh token', headers={'WWW-Authenticate': 'Bearer'})
    return Token(access_token=create_access_token(user_id), refresh_token=raw)


@router.post('/logout', status_code=204)
async def logout(body: RefreshRequest, db: DB):
    await db.execute(RefreshTokens.update().where(
        RefreshTokens.c.token_hash == hash_refresh_token(body.refresh_token),
        RefreshTokens.c.revoked_at.is_(None)).values(revoked_at=datetime.now(timezone.utc)))
    return Response(status_code=204)


@router.post('/password/change')
async def change_password(body: PasswordChange, user: User, db: DB):
    record = await db.fetch_one(sa.select(Guests.c.password_hash).where(Guests.c.id == user['id']))
    valid = await run_in_threadpool(verify_password, body.current_password, record['password_hash'])
    if not valid:
        raise HTTPException(400, 'Current password is incorrect')
    encoded = await run_in_threadpool(hash_password, body.new_password)
    now = datetime.now(timezone.utc)
    async with db.transaction():
        await db.execute(Guests.update().where(Guests.c.id == user['id']).values(password_hash=encoded))
        await db.execute(RefreshTokens.update().where(
            RefreshTokens.c.guest_id == user['id'], RefreshTokens.c.revoked_at.is_(None)
        ).values(revoked_at=now))
    return {'message': 'Password changed.'}


@router.post('/password/reset-request')
async def request_password_reset(body: PasswordResetRequest, db: DB):
    if not conf.smtp_host and conf.app_env.lower() != 'development':
        raise HTTPException(503, 'Password reset email is not configured. Contact support.')
    user = await db.fetch_one(sa.select(Guests.c.id).where(Guests.c.email == body.email))
    response = {'message': RESET_MESSAGE}
    if user is None:
        # Keep the response shape and message the same for unknown addresses.
        await run_in_threadpool(hash_password, secrets.token_urlsafe(24))
        return response

    now = datetime.now(timezone.utc)
    recent = await db.fetch_one(sa.select(PasswordResetTokens.c.created_at).where(
        PasswordResetTokens.c.guest_id == user['id'],
        PasswordResetTokens.c.used_at.is_(None),
        PasswordResetTokens.c.expires_at > now,
    ).order_by(PasswordResetTokens.c.created_at.desc()).limit(1))
    if recent and recent['created_at'] > now - timedelta(minutes=1):
        return response

    raw, digest = new_refresh_token()
    reset_url = f'{conf.frontend_url.rstrip("/")}/?reset_token={quote(raw)}'
    async with db.transaction():
        await db.execute(PasswordResetTokens.update().where(
            PasswordResetTokens.c.guest_id == user['id'],
            PasswordResetTokens.c.used_at.is_(None),
        ).values(used_at=now))
        await db.execute(PasswordResetTokens.insert().values(
            guest_id=user['id'], token_hash=digest,
            expires_at=now + timedelta(minutes=30)))

    if conf.smtp_host:
        try:
            await run_in_threadpool(_send_reset_email, body.email, reset_url)
        except (OSError, smtplib.SMTPException):
            logger.warning('Password reset email delivery failed')
            raise HTTPException(503, 'Could not send reset email. Try again later.')
    elif conf.app_env.lower() == 'development':
        # Local-only convenience; production must deliver the link by SMTP.
        response['reset_url'] = reset_url
    else:
        logger.warning('Password reset requested but SMTP_HOST is not configured')
    return response


@router.post('/password/reset')
async def reset_password(body: PasswordReset, db: DB):
    now = datetime.now(timezone.utc)
    async with db.transaction():
        token = await db.fetch_one(sa.select(PasswordResetTokens).where(
            PasswordResetTokens.c.token_hash == hash_refresh_token(body.token),
        ).with_for_update())
        if token is None or token['used_at'] is not None or token['expires_at'] <= now:
            raise HTTPException(400, 'Reset link is invalid or expired')
        user = await db.fetch_one(sa.select(Guests).where(Guests.c.id == token['guest_id']).with_for_update())
        if user is None or not user['is_active']:
            raise HTTPException(400, 'Reset link is invalid or expired')
        encoded = await run_in_threadpool(hash_password, body.new_password)
        await db.execute(Guests.update().where(Guests.c.id == user['id']).values(password_hash=encoded))
        await db.execute(PasswordResetTokens.update().where(
            PasswordResetTokens.c.id == token['id']).values(used_at=now))
        await db.execute(RefreshTokens.update().where(
            RefreshTokens.c.guest_id == user['id'], RefreshTokens.c.revoked_at.is_(None)
        ).values(revoked_at=now))
    return {'message': 'Password updated. Sign in with your new password.'}
