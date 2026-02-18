import React, { useState, useEffect } from 'react';
import { ClipboardList, RefreshCw, Clock, CheckCircle, Send, FileText, ChevronDown, ChevronUp, Search, Database } from 'lucide-react';
import { PortalLayout } from '@/layouts/PortalLayout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { reApi } from '@/api/endpoints';
import { formatDateTime } from '@/utils/masking';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

interface REActivityLog {
  id: string;
  action: string;
  actionCode: string;
  entityType: string;
  entityId: string | null;
  timestamp: string;
  metadata: any;
}

const navItems = [
  { label: 'Dashboard', href: '/re/dashboard', icon: ClipboardList },
  { label: 'Check Activity Logs', href: '/re/activity-logs', icon: Clock },
];

export default function REActivityLogs() {
  const [logs, setLogs] = useState<REActivityLog[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set());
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

      const response = await reApi.getActivityLogs();
      setLogs(response.data || []);
    } catch (error: any) {
      console.error('Failed to fetch activity logs:', error);
      toast({
        title: 'Error',
        description: error.response?.data?.error || error.message || 'Failed to load activity logs',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  const getActionIcon = (actionCode: string) => {
    switch (actionCode) {
      case 'APPLICATION_RE_VERIFIED':
        return <CheckCircle className="h-4 w-4 text-success" />;
      case 'APPLICATION_FORWARDED':
        return <Send className="h-4 w-4 text-primary" />;
      case 'NID_VALIDATED':
        return <FileText className="h-4 w-4 text-primary" />;
      case 'RE_KIN_LOOKUP':
        return <Search className="h-4 w-4 text-primary" />;
      default:
        return <Clock className="h-4 w-4 text-muted-foreground" />;
    }
  };

  const getActionBadgeVariant = (actionCode: string): "default" | "secondary" | "destructive" | "outline" => {
    switch (actionCode) {
      case 'APPLICATION_RE_VERIFIED':
        return 'default';
      case 'APPLICATION_FORWARDED':
        return 'default';
      case 'NID_VALIDATED':
        return 'secondary';
      case 'RE_KIN_LOOKUP':
        return 'outline';
      default:
        return 'outline';
    }
  };

  if (isLoading) {
    return (
      <PortalLayout role="REPORTING_ENTITY" navItems={navItems}>
        <div className="max-w-6xl mx-auto space-y-6 animate-fade-in">
          <div className="text-center py-12">
            <Clock className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4 animate-spin" />
            <p className="text-muted-foreground">Loading activity logs...</p>
          </div>
        </div>
      </PortalLayout>
    );
  }

  return (
    <PortalLayout role="REPORTING_ENTITY" navItems={navItems}>
      <div className="max-w-6xl mx-auto space-y-6 animate-fade-in">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Activity Logs</h1>
            <p className="text-muted-foreground">
              View all activities performed by your Reporting Entity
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
              Total activities: {logs.length}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {logs.length === 0 ? (
              <div className="text-center py-12">
                <Clock className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
                <p className="text-muted-foreground mb-4">No activity logs found</p>
                <p className="text-sm text-muted-foreground">
                  Activity logs will appear here when you perform actions
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-12"></TableHead>
                      <TableHead>Timestamp</TableHead>
                      <TableHead>Action</TableHead>
                      <TableHead>Entity Type</TableHead>
                      <TableHead>Entity ID</TableHead>
                      <TableHead>Details</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {logs.map((log) => {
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
                              <div className="flex items-center gap-2">
                                {getActionIcon(log.actionCode)}
                                <Badge variant={getActionBadgeVariant(log.actionCode)} className="text-xs">
                                  {log.action}
                                </Badge>
                              </div>
                            </TableCell>
                            <TableCell>
                              <span className="text-sm text-muted-foreground">{log.entityType}</span>
                            </TableCell>
                            <TableCell>
                              {log.entityId ? (
                                <span className="font-mono text-xs">{log.entityId}</span>
                              ) : (
                                <span className="text-sm text-muted-foreground">N/A</span>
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
                              <TableCell colSpan={6} className="bg-muted/30">
                                <div className="py-4 px-4">
                                  <div className="space-y-3">
                                    <div className="flex items-center gap-2 mb-3">
                                      <Database className="h-4 w-4 text-primary" />
                                      <h4 className="font-semibold text-sm">Activity Details</h4>
                                    </div>
                                    <div className="grid grid-cols-2 gap-4 text-sm">
                                      <div>
                                        <span className="text-muted-foreground font-medium">Action Code:</span>
                                        <p className="font-mono text-xs mt-1">{log.actionCode}</p>
                                      </div>
                                      <div>
                                        <span className="text-muted-foreground font-medium">Entity Type:</span>
                                        <p className="mt-1">{log.entityType}</p>
                                      </div>
                                      {log.entityId && (
                                        <div>
                                          <span className="text-muted-foreground font-medium">Entity ID:</span>
                                          <p className="font-mono text-xs mt-1">{log.entityId}</p>
                                        </div>
                                      )}
                                      <div>
                                        <span className="text-muted-foreground font-medium">Timestamp:</span>
                                        <p className="mt-1">{formatDateTime(log.timestamp)}</p>
                                      </div>
                                    </div>
                                    {log.actionCode === 'NID_VALIDATED' && log.metadata && (
                                      <div className="mt-4 pt-4 border-t">
                                        <h4 className="font-semibold text-sm mb-2">NID Validation Details:</h4>
                                        <div className="grid grid-cols-2 gap-4 text-sm">
                                          {log.metadata.nidMasked && (
                                            <div>
                                              <span className="text-muted-foreground font-medium">NID (Masked):</span>
                                              <p className="font-mono text-xs mt-1">{log.metadata.nidMasked}</p>
                                            </div>
                                          )}
                                          {log.metadata.match !== undefined && (
                                            <div>
                                              <span className="text-muted-foreground font-medium">Result:</span>
                                              <p className={`mt-1 font-medium ${log.metadata.match ? 'text-success' : 'text-destructive'}`}>
                                                {log.metadata.match ? '✓ Validated' : '✗ Validation Failed'}
                                              </p>
                                            </div>
                                          )}
                                          {log.metadata.mismatches && log.metadata.mismatches.length > 0 && (
                                            <div className="col-span-2">
                                              <span className="text-muted-foreground font-medium">Mismatches:</span>
                                              <div className="mt-2 space-y-1">
                                                {log.metadata.mismatches.map((mismatch: string, idx: number) => (
                                                  <div key={idx} className="text-xs text-destructive bg-destructive/10 px-2 py-1 rounded">
                                                    {mismatch}
                                                  </div>
                                                ))}
                                              </div>
                                            </div>
                                          )}
                                          {log.metadata.validatedName && (
                                            <div>
                                              <span className="text-muted-foreground font-medium">Validated Name:</span>
                                              <p className="mt-1">{log.metadata.validatedName}</p>
                                            </div>
                                          )}
                                          {log.metadata.validatedDob && (
                                            <div>
                                              <span className="text-muted-foreground font-medium">Validated DOB:</span>
                                              <p className="mt-1">{log.metadata.validatedDob}</p>
                                            </div>
                                          )}
                                          {log.metadata.validatedEmail && (
                                            <div>
                                              <span className="text-muted-foreground font-medium">Validated Email:</span>
                                              <p className="mt-1 text-xs">{log.metadata.validatedEmail}</p>
                                            </div>
                                          )}
                                          {log.metadata.validatedContactNumber && (
                                            <div>
                                              <span className="text-muted-foreground font-medium">Validated Contact:</span>
                                              <p className="mt-1">{log.metadata.validatedContactNumber}</p>
                                            </div>
                                          )}
                                        </div>
                                      </div>
                                    )}
                                    {log.actionCode === 'RE_KIN_LOOKUP' && log.metadata && (
                                      <div className="mt-4 pt-4 border-t">
                                        <h4 className="font-semibold text-sm mb-2">KIN Lookup Details:</h4>
                                        <div className="grid grid-cols-2 gap-4 text-sm">
                                          {log.metadata.kin && (
                                            <div>
                                              <span className="text-muted-foreground font-medium">KIN:</span>
                                              <p className="font-mono text-xs mt-1">{log.metadata.kin}</p>
                                            </div>
                                          )}
                                        </div>
                                      </div>
                                    )}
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
          </CardContent>
        </Card>
      </div>
    </PortalLayout>
  );
}
