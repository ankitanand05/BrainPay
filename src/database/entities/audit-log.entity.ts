import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';

@Entity('audit_logs')
export class AuditLogEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  // UUID matches payments.id type — was VARCHAR(100) which caused a FK type
  // mismatch that would fail at migration time in PostgreSQL.
  // No @ManyToOne relation — audit logs are write-only; loading them via the
  // payment relation is never needed in application code.
  @Column({ type: 'uuid', nullable: true })
  @Index()
  payment_id: string;

  @Column({ type: 'varchar', length: 100 })
  event_type: string;

  @Column({ type: 'varchar', length: 50, nullable: true })
  from_status: string;

  @Column({ type: 'varchar', length: 50, nullable: true })
  to_status: string;

  @Column({ type: 'jsonb', nullable: true })
  metadata: Record<string, unknown>;

  @Column({ type: 'varchar', length: 100, nullable: true })
  actor: string;

  @Column({ type: 'varchar', length: 100, nullable: true })
  @Index()
  correlation_id: string;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date;
}
