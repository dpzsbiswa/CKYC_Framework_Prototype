import React, { useState, useEffect, useCallback } from 'react';
import { ClipboardList, BarChart3, Building2, RefreshCw, Clock, Landmark, ChevronDown, ChevronUp, CheckCircle, XCircle, Send, FileText, Users } from 'lucide-react';
import { PortalLayout } from '@/layouts/PortalLayout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { registryApi } from '@/api/endpoints';
import { formatDateTime } from '@/utils/masking';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

interface RejectedApplication {
  applicationId: string;
  rejectedAt: string;
  reason: string;
}

interface ActivityLog {
  id: string;
  action: string;
  entityType: string;
  entityId: string | null;
  timestamp: string;
  metadata: any;
}

interface ReportingEntity {
  id: string;
  email: string;
  name: string;
  createdAt: string;
  statistics: {
    received: number;
    approved: number;
    forwarded: number;
    rejected: number;
  };
  rejectedApplications: RejectedApplication[];
  activityLogs: ActivityLog[];
}

export default function ReportingEntitiesList() {
  const [entities, setEntities] = useState<ReportingEntity[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [userCounts, setUserCounts] = useState({ reportingEntities: 0, bfi: 0 });
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set());

  const toggleRow = (entityId: string) => {
    const newExpanded = new Set(expandedRows);
    if (newExpanded.has(entityId)) {
      newExpanded.delete(entityId);
    } else {
      newExpanded.add(entityId);
    }
    setExpandedRows(newExpanded);
  };

  // Dynamic nav items with counts
  const navItems = [
    { label: 'CKYC Registry', href: '/registry/dashboard', icon: ClipboardList },
    { label: `Reporting Entities (${userCounts.reportingEntities})`, href: '/registry/reporting-entities', icon: Building2 },
    { label: `Bank and Financial Institutions (${userCounts.bfi})`, href: '/registry/bfi', icon: Landmark },
    { label: 'Account Management', href: '/registry/accounts', icon: Users },
    { label: 'CKYC Overall Report', href: '/registry/reports', icon: BarChart3 },
    { label: 'Activity Logs', href: '/registry/activity-logs', icon: Clock },
  ];

  const fetchUserCounts = useCallback(async () => {
    try {
      const response = await registryApi.getUserCounts();
      if (response.data) {
        setUserCounts(response.data);
      }
    } catch (error) {
      console.error('Failed to fetch user counts:', error);
    }
  }, []);

  const fetchReportingEntities = async (silent = false) => {
    try {
      if (!silent) {
        setIsLoading(true);
      } else {
        setIsRefreshing(true);
      }

      const response = await registryApi.getReportingEntities();
      setEntities(response.data || []);
    } catch (error: any) {
      console.error('Failed to fetch reporting entities:', error);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    fetchReportingEntities();
    fetchUserCounts();
  }, []);

  if (isLoading) {
    return (
      <PortalLayout role="REGISTRY_ADMIN" navItems={navItems}>
        <div className="max-w-6xl mx-auto space-y-6 animate-fade-in">
          <div className="text-center py-12">
            <Building2 className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4 animate-spin" />
            <p className="text-muted-foreground">Loading reporting entities...</p>
          </div>
        </div>
      </PortalLayout>
    );
  }

  return (
    <PortalLayout role="REGISTRY_ADMIN" navItems={navItems}>
      <div className="max-w-6xl mx-auto space-y-6 animate-fade-in">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Reporting Entities</h1>
            <p className="text-muted-foreground">View all registered Reporting Entities in the system</p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              fetchReportingEntities(true);
              fetchUserCounts();
            }}
            disabled={isRefreshing}
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${isRefreshing ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Reporting Entities List</CardTitle>
            <CardDescription>
              Total Reporting Entities: {entities.length}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {entities.length === 0 ? (
              <div className="text-center py-12">
                <Building2 className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
                <p className="text-muted-foreground mb-4">No Reporting Entities found</p>
                <p className="text-sm text-muted-foreground">Reporting Entities will appear here when they register</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-12"></TableHead>
                      <TableHead>Name</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Statistics</TableHead>
                      <TableHead>Registered On</TableHead>
                      <TableHead>Details</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {entities.map((entity) => {
                      const isExpanded = expandedRows.has(entity.id);
                      return (
                        <React.Fragment key={entity.id}>
                          <TableRow>
                            <TableCell>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-8 w-8 p-0"
                                onClick={() => toggleRow(entity.id)}
                              >
                                {isExpanded ? (
                                  <ChevronUp className="h-4 w-4" />
                                ) : (
                                  <ChevronDown className="h-4 w-4" />
                                )}
                              </Button>
                            </TableCell>
                            <TableCell className="font-medium">{entity.name}</TableCell>
                            <TableCell>{entity.email}</TableCell>
                            <TableCell>
                              <div className="flex flex-wrap gap-2 text-xs">
                                <Badge variant="outline" className="text-xs">
                                  Received: {entity.statistics.received}
                                </Badge>
                                <Badge variant="outline" className="text-xs text-success">
                                  Approved: {entity.statistics.approved}
                                </Badge>
                                <Badge variant="outline" className="text-xs text-primary">
                                  Forwarded: {entity.statistics.forwarded}
                                </Badge>
                                <Badge variant="outline" className="text-xs text-destructive">
                                  Rejected: {entity.statistics.rejected}
                                </Badge>
                              </div>
                            </TableCell>
                            <TableCell>{formatDateTime(entity.createdAt)}</TableCell>
                            <TableCell>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => toggleRow(entity.id)}
                                className="text-primary"
                              >
                                {isExpanded ? 'Hide' : 'Show'} Details
                              </Button>
                            </TableCell>
                          </TableRow>
                          {isExpanded && (
                            <TableRow key={`${entity.id}-expanded`}>
                              <TableCell colSpan={6} className="bg-muted/30">
                                <div className="py-4 px-4">
                                  <Tabs defaultValue="stats" className="w-full">
                                    <TabsList className="grid w-full grid-cols-3">
                                      <TabsTrigger value="stats">Statistics</TabsTrigger>
                                      <TabsTrigger value="rejected">Rejected Applications</TabsTrigger>
                                      <TabsTrigger value="activity">Activity Logs</TabsTrigger>
                                    </TabsList>
                                    
                                    <TabsContent value="stats" className="mt-4">
                                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                        <Card>
                                          <CardContent className="pt-6">
                                            <div className="flex items-center justify-between">
                                              <div>
                                                <p className="text-sm text-muted-foreground">KYC Requests Received</p>
                                                <p className="text-2xl font-bold">{entity.statistics.received}</p>
                                              </div>
                                              <FileText className="h-8 w-8 text-muted-foreground" />
                                            </div>
                                          </CardContent>
                                        </Card>
                                        <Card>
                                          <CardContent className="pt-6">
                                            <div className="flex items-center justify-between">
                                              <div>
                                                <p className="text-sm text-muted-foreground">Approved</p>
                                                <p className="text-2xl font-bold text-success">{entity.statistics.approved}</p>
                                              </div>
                                              <CheckCircle className="h-8 w-8 text-success" />
                                            </div>
                                          </CardContent>
                                        </Card>
                                        <Card>
                                          <CardContent className="pt-6">
                                            <div className="flex items-center justify-between">
                                              <div>
                                                <p className="text-sm text-muted-foreground">Forwarded for KIN</p>
                                                <p className="text-2xl font-bold text-primary">{entity.statistics.forwarded}</p>
                                              </div>
                                              <Send className="h-8 w-8 text-primary" />
                                            </div>
                                          </CardContent>
                                        </Card>
                                        <Card>
                                          <CardContent className="pt-6">
                                            <div className="flex items-center justify-between">
                                              <div>
                                                <p className="text-sm text-muted-foreground">Rejected</p>
                                                <p className="text-2xl font-bold text-destructive">{entity.statistics.rejected}</p>
                                              </div>
                                              <XCircle className="h-8 w-8 text-destructive" />
                                            </div>
                                          </CardContent>
                                        </Card>
                                      </div>
                                    </TabsContent>
                                    
                                    <TabsContent value="rejected" className="mt-4">
                                      {entity.rejectedApplications.length === 0 ? (
                                        <div className="text-center py-8">
                                          <p className="text-muted-foreground">No rejected applications</p>
                                        </div>
                                      ) : (
                                        <div className="space-y-3">
                                          {entity.rejectedApplications.map((rejected, idx) => (
                                            <Card key={idx}>
                                              <CardContent className="pt-4">
                                                <div className="flex items-start justify-between">
                                                  <div className="flex-1">
                                                    <p className="font-medium">Application ID: {rejected.applicationId}</p>
                                                    <p className="text-sm text-muted-foreground mt-1">
                                                      Rejected: {formatDateTime(rejected.rejectedAt)}
                                                    </p>
                                                    <div className="mt-2 p-2 bg-destructive/10 rounded border border-destructive/20">
                                                      <p className="text-sm font-medium text-destructive">Rejection Reason:</p>
                                                      <p className="text-sm text-muted-foreground mt-1">{rejected.reason}</p>
                                                    </div>
                                                  </div>
                                                </div>
                                              </CardContent>
                                            </Card>
                                          ))}
                                        </div>
                                      )}
                                    </TabsContent>
                                    
                                    <TabsContent value="activity" className="mt-4">
                                      {entity.activityLogs.length === 0 ? (
                                        <div className="text-center py-8">
                                          <p className="text-muted-foreground">No activity logs found</p>
                                        </div>
                                      ) : (
                                        <div className="space-y-2 max-h-96 overflow-y-auto">
                                          {entity.activityLogs.map((log) => (
                                            <div key={log.id} className="flex items-start gap-3 p-3 border rounded-lg">
                                              <div className="flex-1">
                                                <div className="flex items-center gap-2 mb-1">
                                                  <Badge variant="outline" className="text-xs">
                                                    {log.action === 'APPLICATION_RE_VERIFIED' ? 'Verified' :
                                                     log.action === 'APPLICATION_FORWARDED' ? 'Forwarded' :
                                                     log.action === 'NID_VALIDATED' ? 'NID Validated' : log.action}
                                                  </Badge>
                                                  <span className="text-xs text-muted-foreground">
                                                    {formatDateTime(log.timestamp)}
                                                  </span>
                                                </div>
                                                {log.entityId && (
                                                  <p className="text-xs text-muted-foreground">
                                                    Application ID: <span className="font-mono">{log.entityId}</span>
                                                  </p>
                                                )}
                                              </div>
                                            </div>
                                          ))}
                                        </div>
                                      )}
                                    </TabsContent>
                                  </Tabs>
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
