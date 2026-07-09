import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

@Schema({ timestamps: true, collection: 'separation_policies' })
export class SeparationPolicy extends Document {
  @Prop({ default: 30 }) defaultNoticePeriodDays: number;
  @Prop({ default: true }) exitInterviewMandatory: boolean;
  @Prop({ default: true }) allowWithdrawal: boolean;
  @Prop({ default: '1.0' }) version: string;
}

export const SeparationPolicySchema = SchemaFactory.createForClass(SeparationPolicy);
