import React, { useState, useEffect } from 'react';
import { Database, RefreshCw, CheckCircle, XCircle, Clock, FileText, ChevronDown, ChevronUp, User } from 'lucide-react';
import { PortalLayout } from '@/layouts/PortalLayout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { nidApi } from '@/api/endpoints';
import { formatDateTime } from '@/utils/masking';
import { NIDActivityLog, NIDUserActivityLog } from '@/types';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

const navItems = [
  { label: 'All Records', href: '/nid/records', icon: Database },
  { label: 'Add Record', href: '/nid/add', icon: FileText },
  { label: 'Check Activity Logs', href: '/nid/activity-logs', icon: Clock },
];

export default function NIDActivityLogs() {
  const [validationLogs, setValidationLogs] = useState<NIDActivityLog[]>([]);
  const [userActivityLogs, setUserActivityLogs] = useState<NIDUserActivityLog[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set());
  const [activeTab, setActiveTab] = useState<'validation' | 'user-activity'>('validation');
  const { toast } = useToast();

  const toggleRow = (logId: string) => {
    const newExpanded = new Set(expandedRows);
    if (newExpanded.has(logId)) {
      newExpanded.delete(logId);
    } else {
      newExpanded.add(logId);
    }
    setExpandedRows(newExpanded);
  };

  useEffect(() => {
    fetchActivityLogs();
  }, []);

  const fetchActivityLogs = async (silent = false) => {
    try {
      if (!silent) {
        setIsLoading(true);
      } else {
        setIsRefreshing(true);
      }

      // Fetch both types of logs in parallel
      const [validationResponse, userActivityResponse] = await Promise.all([
        nidApi.getActivityLogs(),
        nidApi.getUserActivityLogs(),
      ]);

      setValidationLogs(validationResponse.data || []);
      setUserActivityLogs(userActivityResponse.data || []);
    } catch (error: any) {
      console.error('Failed to fetch NID activity logs:', error);
      toast({
        title: 'Error',
        description: error.message || 'Failed to load activity logs',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  if (isLoading) {
    return (
      <PortalLayout role="NID_ADMIN" navItems={navItems}>
        <div className="max-w-6xl mx-auto space-y-6 animate-fade-in">
          <div className="text-center py-12">
            <Database className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4 animate-spin" />
            <p className="text-muted-foreground">Loading activity logs...</p>
          </div>
        </div>
      </PortalLayout>
    );
  }

  return (
    <PortalLayout role="NID_ADMIN" navItems={navItems}>
      <div className="max-w-6xl mx-auto space-y-6 animate-fade-in">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">NID Activity Logs</h1>
            <p className="text-muted-foreground">
              View validation history and admin user activity logs
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => fetchActivityLogs(true)}
            disabled={isRefreshing}
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${isRefreshing ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Activity History</CardTitle>
            <CardDescription>
              {activeTab === 'validation' 
                ? `Total validations: ${validationLogs.length}`
                : `Total user activities: ${userActivityLogs.length}`}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as 'validation' | 'user-activity')}>
              <TabsList className="grid w-full grid-cols-2 mb-4">
                <TabsTrigger value="validation">Validation History</TabsTrigger>
                <TabsTrigger value="user-activity">Admin User Activity Logs</TabsTrigger>
              </TabsList>

              <TabsContent value="validation" className="mt-0">
                {validationLogs.length === 0 ? (
                  <div className="text-center py-12">
                    <Clock className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
                    <p className="text-muted-foreground mb-4">No validation activity logs found</p>
                    <p className="text-sm text-muted-foreground">
                      Activity logs will appear here when reporting entities validate NID details
                    </p>
                  </div>
                ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-12"></TableHead>
                      <TableHead>Timestamp</TableHead>
                      <TableHead>Reporting Entity</TableHead>
                      <TableHead>NID (Masked)</TableHead>
                      <TableHead>Result</TableHead>
                      <TableHead>Mismatches</TableHead>
                      <TableHead>Details</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {validationLogs.map((log) => {
                      const isExpanded = expandedRows.has(log.id);
                      return (
                        <React.Fragment key={log.id}>
                          <TableRow>
                            <TableCell>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-8 w-8 p-0"
                                onClick={() => toggleRow(log.id)}
                              >
                                {isExpanded ? (
                                  <ChevronUp className="h-4 w-4" />
                                ) : (
                                  <ChevronDown className="h-4 w-4" />
                                )}
                              </Button>
                            </TableCell>
                            <TableCell className="whitespace-nowrap">
                              {formatDateTime(log.timestamp)}
                            </TableCell>
                            <TableCell>
                              <div className="space-y-1">
                                <div className="font-medium">{log.reportingEntity.name}</div>
                                <div className="text-xs text-muted-foreground">
                                  {log.reportingEntity.email}
                                </div>
                                <div className="text-xs text-muted-foreground">
                                  {log.reportingEntity.role}
                                </div>
                              </div>
                            </TableCell>
                            <TableCell className="font-mono">{log.nidDetails.nidMasked}</TableCell>
                            <TableCell>
                              {log.validationResult.validated ? (
                                <div className="flex items-center gap-2 text-success">
                                  <CheckCircle className="h-4 w-4" />
                                  <span className="font-medium">Validated</span>
                                </div>
                              ) : (
                                <div className="flex items-center gap-2 text-destructive">
                                  <XCircle className="h-4 w-4" />
                                  <span className="font-medium">Not Validated</span>
                                </div>
                              )}
                            </TableCell>
                            <TableCell>
                              {log.validationResult.mismatches.length > 0 ? (
                                <div className="space-y-1 max-w-xs">
                                  {log.validationResult.mismatches.map((mismatch, idx) => (
                                    <div
                                      key={idx}
                                      className="text-xs text-destructive bg-destructive/10 px-2 py-1 rounded"
                                    >
                                      {mismatch}
                                    </div>
                                  ))}
                                </div>
                              ) : (
                                <span className="text-sm text-muted-foreground">None</span>
                              )}
                            </TableCell>
                            <TableCell>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => toggleRow(log.id)}
                                className="text-primary"
                              >
                                {isExpanded ? 'Hide' : 'Show'} Details
                              </Button>
                            </TableCell>
                          </TableRow>
                          {isExpanded && (
                            <TableRow key={`${log.id}-expanded`}>
                              <TableCell colSpan={7} className="bg-muted/30">
                                <div className="py-4 px-4">
                                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    {/* Stored Details (from Database) */}
                                    <div className="space-y-3">
                                      <div className="flex items-center gap-2 mb-3">
                                        <Database className="h-4 w-4 text-primary" />
                                        <h4 className="font-semibold text-sm">Stored in Database</h4>
                                      </div>
                                      <div className="space-y-2 text-sm">
                                        <div className="grid grid-cols-3 gap-2">
                                          <span className="text-muted-foreground font-medium">Name:</span>
                                          <span className="col-span-2 font-mono">{log.storedDetails.name}</span>
                                        </div>
                                        <div className="grid grid-cols-3 gap-2">
                                          <span className="text-muted-foreground font-medium">DOB:</span>
                                          <span className="col-span-2 font-mono">{log.storedDetails.dob}</span>
                                        </div>
                                        <div className="grid grid-cols-3 gap-2">
                                          <span className="text-muted-foreground font-medium">Email:</span>
                                          <span className="col-span-2 font-mono truncate" title={log.storedDetails.email}>
                                            {log.storedDetails.email}
                                          </span>
                                        </div>
                                        <div className="grid grid-cols-3 gap-2">
                                          <span className="text-muted-foreground font-medium">Contact:</span>
                                          <span className="col-span-2 font-mono">{log.storedDetails.contactNumber}</span>
                                        </div>
                                      </div>
                                    </div>

                                    {/* Validated Details (from Reporting Entity) */}
                                    <div className="space-y-3">
                                      <div className="flex items-center gap-2 mb-3">
                                        <CheckCircle className={`h-4 w-4 ${log.validationResult.validated ? 'text-success' : 'text-destructive'}`} />
                                        <h4 className="font-semibold text-sm">Validated by RE</h4>
                                      </div>
                                      <div className="space-y-2 text-sm">
                                        <div className="grid grid-cols-3 gap-2">
                                          <span className="text-muted-foreground font-medium">Name:</span>
                                          <span className={`col-span-2 font-mono ${log.storedDetails.name !== log.validatedDetails.name ? 'text-destructive' : ''}`}>
                                            {log.validatedDetails.name}
                                          </span>
                                        </div>
                                        <div className="grid grid-cols-3 gap-2">
                                          <span className="text-muted-foreground font-medium">DOB:</span>
                                          <span className={`col-span-2 font-mono ${log.storedDetails.dob !== log.validatedDetails.dob ? 'text-destructive' : ''}`}>
                                            {log.validatedDetails.dob}
                                          </span>
                                        </div>
                                        <div className="grid grid-cols-3 gap-2">
                                          <span className="text-muted-foreground font-medium">Email:</span>
                                          <span className={`col-span-2 font-mono truncate ${log.storedDetails.email !== log.validatedDetails.email ? 'text-destructive' : ''}`} title={log.validatedDetails.email}>
                                            {log.validatedDetails.email}
                                          </span>
                                        </div>
                                        <div className="grid grid-cols-3 gap-2">
                                          <span className="text-muted-foreground font-medium">Contact:</span>
                                          <span className={`col-span-2 font-mono ${log.storedDetails.contactNumber !== log.validatedDetails.contactNumber ? 'text-destructive' : ''}`}>
                                            {log.validatedDetails.contactNumber}
                                          </span>
                                        </div>
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              </TableCell>
                            </TableRow>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
                )}
              </TabsContent>

              <TabsContent value="user-activity" className="mt-0">
                {userActivityLogs.length === 0 ? (
                  <div className="text-center py-12">
                    <User className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
                    <p className="text-muted-foreground mb-4">No admin user activity logs found</p>
                    <p className="text-sm text-muted-foreground">
                      Activity logs will appear here when NID admins create, update, or delete NID records
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Timestamp</TableHead>
                          <TableHead>Action</TableHead>
                          <TableHead>Admin User</TableHead>
                          <TableHead>NID (Masked)</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {userActivityLogs.map((log) => (
                          <TableRow key={log.id}>
                            <TableCell className="whitespace-nowrap">
                              {formatDateTime(log.timestamp)}
                            </TableCell>
                            <TableCell>
                              <span className="font-medium">{log.action}</span>
                            </TableCell>
                            <TableCell>
                              <div className="space-y-1">
                                <div className="font-medium">{log.user.name}</div>
                                <div className="text-xs text-muted-foreground">
                                  {log.user.email}
                                </div>
                              </div>
                            </TableCell>
                            <TableCell className="font-mono">{log.nidDetails.nidMasked}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>
    </PortalLayout>
  );
}
