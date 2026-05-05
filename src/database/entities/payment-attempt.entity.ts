import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { PaymentEntity } from './payment.entity';

@Entity('payment_attempts')
export class PaymentAttemptEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => PaymentEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'payment_id' })
  @Index()
  payment: PaymentEntity;

  @Column({ type: 'varchar', length: 50, nullable: true })
  gateway_name: string;

  @Column({ type: 'varchar', length: 100 })
  attempt_type: string;

  @Column({ type: 'varchar', length: 50, nullable: true })
  status: string;

  @Column({ type: 'jsonb', nullable: true })
  request_payload: Record<string, unknown>;

  @Column({ type: 'jsonb', nullable: true })
  response_payload: Record<string, unknown>;

  @Column({ type: 'int', nullable: true })
  http_status_code: number;

  @Column({ type: 'text', nullable: true })
  error_message: string;

  @Column({ type: 'int', default: 0 })
  duration_ms: number;

  @Column({ type: 'varchar', length: 100, nullable: true })
  @Index()
  correlation_id: string;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date;
}
