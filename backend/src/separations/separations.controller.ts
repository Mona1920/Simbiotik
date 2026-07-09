import {
  Body, Controller, Get, Param, Patch, Post, Req, Res,
  UploadedFile, UploadedFiles, UseGuards, UseInterceptors, ParseIntPipe,
} from '@nestjs/common';
import { FileInterceptor, FilesInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname, join } from 'path';
import * as fs from 'fs';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Response } from 'express';
import { SeparationsService } from './separations.service';
import { JwtAuthGuard } from '../common/jwt-auth.guard';
import { RolesGuard } from '../common/roles.guard';
import { Roles } from '../common/roles.decorator';

@ApiTags('Separations')
@ApiBearerAuth()
@Controller()
@UseGuards(JwtAuthGuard)
export class SeparationsController {
  constructor(private svc: SeparationsService) {}

  @Get('separation-policies')
  getPolicy() { return this.svc.getPolicyConfig(); }

  @Post('separation-policies')
  @UseGuards(RolesGuard)
  @Roles('admin', 'hr_manager')
  updatePolicy(@Body() body: any) { return this.svc.updatePolicy(body); }

  @Get('separations/dashboard')
  @UseGuards(RolesGuard)
  @Roles('admin', 'hr_manager', 'reporting_manager', 'manager', 'project_manager')
  dashboard() { return this.svc.getDashboardStats(); }

  @Get('separations/reports')
  @UseGuards(RolesGuard)
  @Roles('admin', 'hr_manager', 'reporting_manager', 'manager', 'project_manager')
  reports() { return this.svc.getReports(); }

  @Get('separations/resignation-statuses')
  resignationStatuses() { return this.svc.getResignationStatusConfig(); }

  @Get('separations/notifications')
  notifications(@Req() req: any) { return this.svc.getNotifications(req.user); }

  @Get('separations/my')
  my(@Req() req: any) { return this.svc.findByEmployee(req.user?.employeeId); }

  @Get('separations')
  findAll(@Req() req: any) { return this.svc.findAll(req.user); }

  @Get('separations/:id')
  findOne(@Param('id') id: string) { return this.svc.findOne(id); }

  @Get('separations/:id/documents/:index')
  downloadDoc(@Param('id') id: string, @Param('index', ParseIntPipe) i: number, @Res() res: Response) {
    return this.svc.downloadDocument(id, i, res);
  }

  @Post('separations')
  @UseInterceptors(FilesInterceptor('documents', 5, {
    storage: diskStorage({
      destination: (_r, _f, cb) => {
        const dir = join(process.cwd(), 'uploads', 'separation-documents');
        fs.mkdirSync(dir, { recursive: true });
        cb(null, dir);
      },
      filename: (_r, f, cb) => cb(null, `sep-${Date.now()}${extname(f.originalname)}`),
    }),
  }))
  create(@Body() body: any, @Req() req: any, @UploadedFiles() files?: Express.Multer.File[]) {
    return this.svc.create({ ...body, employeeId: req.user?.employeeId, employeeName: req.user?.name, applicantEmail: req.user?.email }, files, req.user);
  }

  @Patch('separations/:id/approve')
  @UseGuards(RolesGuard)
  @Roles('admin', 'hr_manager', 'reporting_manager', 'manager', 'project_manager')
  parallelApprove(@Param('id') id: string, @Body() body: { approvalKey: string; decision: string; comments?: string }, @Req() req: any) {
    return this.svc.parallelApprove(id, req.user, body.approvalKey, body.decision, body.comments);
  }

  @Patch('separations/:id/manager-approve')
  @UseGuards(RolesGuard)
  @Roles('admin', 'reporting_manager', 'manager', 'project_manager')
  mgrApprove(@Param('id') id: string, @Body('comments') c: string, @Req() req: any) {
    return this.svc.managerApprove(id, req.user, c);
  }

  @Patch('separations/:id/manager-reject')
  @UseGuards(RolesGuard)
  @Roles('admin', 'reporting_manager', 'manager', 'project_manager')
  mgrReject(@Param('id') id: string, @Body('reason') r: string, @Req() req: any) {
    return this.svc.managerReject(id, req.user, r);
  }

  @Patch('separations/:id/hr-approve')
  @UseGuards(RolesGuard)
  @Roles('admin', 'hr_manager')
  hrApprove(@Param('id') id: string, @Body('comments') c: string, @Req() req: any) {
    return this.svc.hrApprove(id, req.user, c);
  }

  @Patch('separations/:id/hr-reject')
  @UseGuards(RolesGuard)
  @Roles('admin', 'hr_manager')
  hrReject(@Param('id') id: string, @Body('reason') r: string, @Req() req: any) {
    return this.svc.hrReject(id, req.user, r);
  }

  @Patch('separations/:id/hr-group-approve')
  @UseGuards(RolesGuard)
  @Roles('admin', 'hr_manager')
  hrGroupApprove(@Param('id') id: string, @Body('comments') c: string, @Req() req: any) {
    return this.svc.hrGroupApprove(id, req.user, c);
  }

  @Patch('separations/:id/hr-group-reject')
  @UseGuards(RolesGuard)
  @Roles('admin', 'hr_manager')
  hrGroupReject(@Param('id') id: string, @Body('reason') r: string, @Req() req: any) {
    return this.svc.hrGroupReject(id, req.user, r);
  }

  @Patch('separations/:id/withdraw')
  withdraw(@Param('id') id: string, @Req() req: any) {
    return this.svc.withdraw(id, req.user?.employeeId);
  }

  @Patch('separations/:id/noc/:dept')
  @UseGuards(RolesGuard)
  @Roles('admin', 'hr_manager', 'reporting_manager', 'manager', 'project_manager')
  noc(@Param('id') id: string, @Param('dept') dept: string, @Body() body: any, @Req() req: any) {
    return this.svc.updateNoc(id, dept, body, req.user);
  }

  @Post('separations/:id/documents')
  @UseInterceptors(FileInterceptor('file', {
    storage: diskStorage({
      destination: (_r, _f, cb) => {
        const dir = join(process.cwd(), 'uploads', 'separation-documents');
        fs.mkdirSync(dir, { recursive: true });
        cb(null, dir);
      },
      filename: (_r, f, cb) => cb(null, `doc-${Date.now()}${extname(f.originalname)}`),
    }),
  }))
  uploadDoc(@Param('id') id: string, @Body('type') type: string, @UploadedFile() file: Express.Multer.File, @Req() req: any) {
    return this.svc.uploadDocument(id, file, type, req.user);
  }

  @Patch('separations/:id/clearance/:dept')
  @UseGuards(RolesGuard)
  @Roles('admin', 'hr_manager', 'reporting_manager', 'manager', 'project_manager')
  clearance(@Param('id') id: string, @Param('dept') dept: string, @Body('status') status: string) {
    return this.svc.updateClearance(id, dept, status);
  }

  @Patch('separations/:id/kt')
  kt(@Param('id') id: string, @Body() body: any) { return this.svc.updateKT(id, body); }

  @Patch('separations/:id/assets')
  @UseGuards(RolesGuard)
  @Roles('admin', 'hr_manager')
  assets(@Param('id') id: string, @Body() body: any) { return this.svc.updateAssets(id, body); }

  @Post('separations/:id/exit-interview')
  @UseGuards(RolesGuard)
  @Roles('admin', 'hr_manager')
  exitInterview(@Param('id') id: string, @Body() body: any) {
    return this.svc.saveExitInterview(id, body);
  }

  @Post('separations/:id/settlement')
  @UseGuards(RolesGuard)
  @Roles('admin', 'hr_manager')
  settlement(@Param('id') id: string, @Body() body: any, @Req() req: any) {
    return this.svc.saveSettlement(id, body, req.user);
  }

  @Patch('separations/:id/complete')
  @UseGuards(RolesGuard)
  @Roles('admin', 'hr_manager')
  complete(@Param('id') id: string) { return this.svc.markSeparated(id); }
}
