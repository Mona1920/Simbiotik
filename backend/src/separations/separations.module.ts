import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { SeparationsController } from './separations.controller';
import { SeparationsService } from './separations.service';
import { Separation, SeparationSchema } from './schemas/separation.schema';
import { SeparationPolicy, SeparationPolicySchema } from './schemas/separation-policy.schema';
import { Employee, EmployeeSchema } from '../employees/schemas/employee.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Separation.name, schema: SeparationSchema },
      { name: SeparationPolicy.name, schema: SeparationPolicySchema },
      { name: Employee.name, schema: EmployeeSchema },
    ]),
  ],
  controllers: [SeparationsController],
  providers: [SeparationsService],
  exports: [SeparationsService],
})
export class SeparationsModule {}
