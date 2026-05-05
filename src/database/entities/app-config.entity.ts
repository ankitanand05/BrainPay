import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('app_configs')
export class AppConfigEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 100 })
  @Index({ unique: true })
  app_id: string;

  @Column({ type: 'varchar', length: 255 })
  app_name: string;

  @Column({ type: 'varchar', length: 50, default: 'iveri' })
  gateway_name: string;

  @Column({ type: 'varchar', length: 100, nullable: true })
  gateway_application_id: string;

  @Column({ type: 'varchar', length: 100, nullable: true })
  gateway_certificate_id: string;

  @Column({ type: 'varchar', length: 10, default: 'Test' })
  gateway_mode: string;

  @Column({ type: 'jsonb', nullable: true })
  gateway_config: Record<string, unknown>;

  @Column({ type: 'boolean', default: true })
  is_active: boolean;

  @Column({ type: 'varchar', length: 255, nullable: true })
  webhook_url: string;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at: Date;
}
