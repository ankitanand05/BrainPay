import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';

@Entity('idempotency_keys')
export class IdempotencyKeyEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 500 })
  @Index({ unique: true })
  key: string;

  @Column({ type: 'varchar', length: 100 })
  resource_type: string;

  @Column({ type: 'varchar', length: 100, nullable: true })
  resource_id: string;

  @Column({ type: 'int' })
  response_status: number;

  @Column({ type: 'jsonb' })
  response_body: Record<string, unknown>;

  @Column({ type: 'varchar', length: 100 })
  app_id: string;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date;

  @Column({ type: 'timestamptz' })
  expires_at: Date;
}
