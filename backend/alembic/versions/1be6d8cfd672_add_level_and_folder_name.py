"""add level and folder_name

Revision ID: 1be6d8cfd672
Revises: 06c83081bf6e
Create Date: 2026-02-28 16:39:09.462978

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '1be6d8cfd672'
down_revision: Union[str, None] = '06c83081bf6e'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        'notes',
        sa.Column('level', sa.String(length=20), nullable=False, server_default='file')
    )

    op.alter_column('notes', 'level', server_default=None)

    op.add_column(
        'notes',
        sa.Column('folder_name', sa.String(length=255), nullable=True)
    )

    op.create_index(op.f('ix_notes_folder_name'), 'notes', ['folder_name'], unique=False)
    op.create_index(op.f('ix_notes_level'), 'notes', ['level'], unique=False)


def downgrade() -> None:
    op.drop_index(op.f('ix_notes_level'), table_name='notes')
    op.drop_index(op.f('ix_notes_folder_name'), table_name='notes')
    op.drop_column('notes', 'folder_name')
    op.drop_column('notes', 'level')