import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { PaymentEntity } from './payment.entity';

@Entity('webhook_logs')
export class WebhookLogEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => PaymentEntity, { nullable: true, onDelete: 'SET NULL' })
  @Index()
  payment: PaymentEntity;

  @Column({ type: 'varchar', length: 100 })
  @Index()
  gateway_name: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  @Index({ unique: true })
  gateway_event_id: string;

  @Column({ type: 'jsonb' })
  raw_payload: Record<string, unknown>;

  @Column({ type: 'jsonb', nullable: true })
  raw_headers: Record<string, unknown>;

  @Column({ type: 'boolean', default: false })
  @Index()
  processed: boolean;

  @Column({ type: 'varchar', length: 50, nullable: true })
  processing_result: string;

  @Column({ type: 'text', nullable: true })
  processing_error: string;

  @Column({ type: 'boolean', default: false })
  signature_verified: boolean;

  @Column({ type: 'int', default: 0 })
  processing_attempts: number;

  @Column({ type: 'varchar', length: 100, nullable: true })
  @Index()
  correlation_id: string;

  @CreateDateColumn({ type: 'timestamptz' })
  received_at: Date;

  @Column({ type: 'timestamptz', nullable: true })
  processed_at: Date;
}
