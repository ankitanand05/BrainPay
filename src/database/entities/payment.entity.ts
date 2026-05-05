import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { PaymentStatus } from '../../modules/payments/enums/payment-status.enum';
import { PaymentAttemptEntity } from './payment-attempt.entity';
import { WebhookLogEntity } from './webhook-log.entity';

@Entity('payments')
@Index(['app_id', 'status'])
@Index(['merchant_id', 'status'])
@Index(['created_at'])
export class PaymentEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 100 })
  @Index()
  app_id: string;

  @Column({ type: 'varchar', length: 100 })
  @Index()
  merchant_id: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  customer_id: string;

  @Column({ type: 'varchar', length: 255 })
  @Index()
  reference_id: string;

  @Column({ type: 'bigint' })
  amount: number;

  @Column({ type: 'varchar', length: 3 })
  currency: string;

  @Column({ type: 'enum', enum: PaymentStatus, default: PaymentStatus.CREATED })
  @Index()
  status: PaymentStatus;

  @Column({ type: 'varchar', length: 50 })
  gateway_name: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  @Index()
  gateway_transaction_id: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  gateway_request_id: string;

  @Column({ type: 'text', nullable: true })
  payment_url: string;

  @Column({ type: 'varchar', length: 500 })
  @Index({ unique: true })
  idempotency_key: string;

  @Column({ type: 'jsonb', nullable: true })
  metadata: Record<string, unknown>;

  @Column({ type: 'text', nullable: true })
  failure_reason: string;

  @Column({ type: 'int', default: 0 })
  retry_count: number;

  @Column({ type: 'timestamptz', nullable: true })
  last_retry_at: Date;

  @Column({ type: 'timestamptz', nullable: true })
  expires_at: Date;

  @Column({ type: 'varchar', length: 255, nullable: true })
  cardholder_name: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  cardholder_email: string;

  @Column({ type: 'varchar', length: 500, nullable: true })
  order_description: string;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at: Date;

  @OneToMany(() => PaymentAttemptEntity, (attempt) => attempt.payment, { cascade: false })
  attempts: PaymentAttemptEntity[];

  @OneToMany(() => WebhookLogEntity, (log) => log.payment, { cascade: false })
  webhook_logs: WebhookLogEntity[];

}
