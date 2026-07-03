import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

@Schema({ timestamps: true, collection: 'attendance' })
export class Attendance extends Document {
  @Prop({ required: true }) employeeId!: string;
  @Prop({ required: true }) date!: string;
  @Prop({ required: true, enum: ['Present', 'Absent', 'Late', 'Half Day'] }) status!: string;
  @Prop() remarks?: string;
}

export const AttendanceSchema = SchemaFactory.createForClass(Attendance);
AttendanceSchema.index({ employeeId: 1, date: 1 }, { unique: true });
