"""Persist guest profile details and add one-time password reset tokens."""
import sqlalchemy as sa
from alembic import op

revision = '0007_profile_and_password_reset'
down_revision = '0006_payment_method'
branch_labels = None
depends_on = None


def upgrade():
    op.add_column('guests', sa.Column('display_name', sa.String(length=80), nullable=True))
    op.add_column('guests', sa.Column('phone', sa.String(length=32), nullable=True))
    op.add_column('guests', sa.Column('birth_date', sa.Date(), nullable=True))
    op.add_column('guests', sa.Column('citizenship', sa.String(length=80), nullable=True))
    op.add_column('guests', sa.Column('gender', sa.String(length=16), nullable=True))
    op.add_column('guests', sa.Column('address', sa.String(length=240), nullable=True))
    op.create_check_constraint(
        'ck_guest_gender', 'guests', "gender IS NULL OR gender IN ('female', 'male', 'other', 'prefer-not')")
    op.create_table(
        'password_reset_tokens',
        sa.Column('id', sa.Uuid(), primary_key=True,
                  server_default=sa.text('gen_random_uuid()'), nullable=False),
        sa.Column('guest_id', sa.Uuid(), sa.ForeignKey('guests.id', ondelete='CASCADE'), nullable=False),
        sa.Column('token_hash', sa.String(length=64), unique=True, nullable=False),
        sa.Column('expires_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('used_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_index('ix_password_reset_tokens_guest_id', 'password_reset_tokens', ['guest_id'])


def downgrade():
    op.drop_index('ix_password_reset_tokens_guest_id', table_name='password_reset_tokens')
    op.drop_table('password_reset_tokens')
    op.drop_constraint('ck_guest_gender', 'guests', type_='check')
    for column in ('address', 'gender', 'citizenship', 'birth_date', 'phone', 'display_name'):
        op.drop_column('guests', column)
