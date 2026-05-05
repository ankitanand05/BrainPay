import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';

export enum OutboxStatus {
  PENDING = 'PENDING',
  PUBLISHED = 'PUBLISHED',
  FAILED = 'FAILED',
  DEAD_LETTERED = 'DEAD_LETTERED',
}

@Entity('outbox_events')
@Index(['status', 'next_retry_at'])
export class OutboxEventEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 100 })
  @Index()
  aggregate_id: string;

  @Column({ type: 'varchar', length: 100 })
  aggregate_type: string;

  @Column({ type: 'varchar', length: 100 })
  @Index()
  event_type: string;

  @Column({ type: 'jsonb' })
  payload: Record<string, unknown>;

  @Column({ type: 'enum', enum: OutboxStatus, default: OutboxStatus.PENDING })
  @Index()
  status: OutboxStatus;

  @Column({ type: 'int', default: 0 })
  retry_count: number;

  @Column({ type: 'timestamptz', nullable: true })
  published_at: Date;

  @Column({ type: 'timestamptz', nullable: true })
  next_retry_at: Date;

  @Column({ type: 'timestamptz', nullable: true })
  dead_lettered_at: Date;

  @Column({ type: 'text', nullable: true })
  last_error: string;

  @Column({ type: 'varchar', length: 100, nullable: true })
  correlation_id: string;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date;
}
