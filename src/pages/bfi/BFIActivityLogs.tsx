import React, { useState, useEffect } from 'react';
import { Search, RefreshCw, Clock, CheckCircle, XCircle, Save, ChevronDown, ChevronUp, Database, FileText } from 'lucide-react';
import { PortalLayout } from '@/layouts/PortalLayout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { bfiApi } from '@/api/endpoints';
import { formatDateTime } from '@/utils/masking';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

interface BFIActivityLog {
  id: string;
  action: string;
  actionCode: string;
  entityType: string;
  entityId: string | null;
  timestamp: string;
  metadata: any;
}

const navItems = [
  { label: 'KIN Lookup', href: '/bfi/verify', icon: Search },
  { label: 'Check Activity Logs', href: '/bfi/activity-logs', icon: Clock },
];

export default function BFIActivityLogs() {
  const [logs, setLogs] = useState<BFIActivityLog[]>([]);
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

      const response = await bfiApi.getLogs();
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
      case 'BFI_VERIFY_KIN':
        return <CheckCircle className="h-4 w-4 text-success" />;
      case 'BFI_VERIFY_KIN_FAILED':
        return <XCircle className="h-4 w-4 text-destructive" />;
      case 'BFI_SAVE_KYC':
        return <Save className="h-4 w-4 text-primary" />;
      default:
        return <Clock className="h-4 w-4 text-muted-foreground" />;
    }
  };

  const getActionBadgeVariant = (actionCode: string): "default" | "secondary" | "destructive" | "outline" => {
    switch (actionCode) {
      case 'BFI_VERIFY_KIN':
        return 'default';
      case 'BFI_VERIFY_KIN_FAILED':
        return 'destructive';
      case 'BFI_SAVE_KYC':
        return 'secondary';
      default:
        return 'outline';
    }
  };

  if (isLoading) {
    return (
      <PortalLayout role="BFI" navItems={navItems}>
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
    <PortalLayout role="BFI" navItems={navItems}>
      <div className="max-w-6xl mx-auto space-y-6 animate-fade-in">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Activity Logs</h1>
            <p className="text-muted-foreground">
              View all activities performed by your Bank and Financial Institution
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
                                    {log.actionCode === 'BFI_VERIFY_KIN' && log.metadata && (
                                      <div className="mt-4 pt-4 border-t">
                                        <h4 className="font-semibold text-sm mb-2">KIN Verification Details:</h4>
                                        <div className="grid grid-cols-2 gap-4 text-sm">
                                          {log.metadata.kin && (
                                            <div>
                                              <span className="text-muted-foreground font-medium">KIN:</span>
                                              <p className="font-mono text-xs mt-1">{log.metadata.kin}</p>
                                            </div>
                                          )}
                                          <div>
                                            <span className="text-muted-foreground font-medium">Status:</span>
                                            <p className="mt-1 text-success font-medium">✓ Verified Successfully</p>
                                          </div>
                                        </div>
                                      </div>
                                    )}
                                    {log.actionCode === 'BFI_VERIFY_KIN_FAILED' && log.metadata && (
                                      <div className="mt-4 pt-4 border-t">
                                        <h4 className="font-semibold text-sm mb-2">KIN Verification Failed:</h4>
                                        <div className="grid grid-cols-2 gap-4 text-sm">
                                          {log.metadata.kin && (
                                            <div>
                                              <span className="text-muted-foreground font-medium">KIN:</span>
                                              <p className="font-mono text-xs mt-1">{log.metadata.kin}</p>
                                            </div>
                                          )}
                                          <div>
                                            <span className="text-muted-foreground font-medium">Status:</span>
                                            <p className="mt-1 text-destructive font-medium">✗ Verification Failed</p>
                                          </div>
                                          {log.metadata.reason && (
                                            <div className="col-span-2">
                                              <span className="text-muted-foreground font-medium">Reason:</span>
                                              <p className="mt-1 text-destructive">{log.metadata.reason === 'not_found' ? 'KIN not found' : log.metadata.reason}</p>
                                            </div>
                                          )}
                                        </div>
                                      </div>
                                    )}
                                    {log.actionCode === 'BFI_SAVE_KYC' && log.metadata && (
                                      <div className="mt-4 pt-4 border-t">
                                        <h4 className="font-semibold text-sm mb-2">KYC Save Details:</h4>
                                        <div className="grid grid-cols-2 gap-4 text-sm">
                                          {log.metadata.kin && (
                                            <div>
                                              <span className="text-muted-foreground font-medium">KIN:</span>
                                              <p className="font-mono text-xs mt-1">{log.metadata.kin}</p>
                                            </div>
                                          )}
                                          <div>
                                            <span className="text-muted-foreground font-medium">Status:</span>
                                            <p className="mt-1 text-success font-medium">✓ KYC Saved</p>
                                          </div>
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
