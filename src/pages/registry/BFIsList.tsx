import React, { useState, useEffect, useCallback } from 'react';
import { ClipboardList, BarChart3, Building2, RefreshCw, Clock, Landmark, ChevronDown, ChevronUp, Database, FileText, Users } from 'lucide-react';
import { PortalLayout } from '@/layouts/PortalLayout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { registryApi } from '@/api/endpoints';
import { formatDateTime, maskNid } from '@/utils/masking';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

interface SavedKycDetail {
  id: string;
  kin: string;
  kycData: any;
  savedAt: string;
  updatedAt: string;
}

interface ActivityLog {
  id: string;
  action: string;
  entityType: string;
  entityId: string | null;
  timestamp: string;
  metadata: any;
}

interface BFIUser {
  id: string;
  email: string;
  name: string;
  createdAt: string;
  savedKycCount: number;
  savedKycDetails: SavedKycDetail[];
  activityLogs: ActivityLog[];
}

export default function BFIsList() {
  const [bfiUsers, setBfiUsers] = useState<BFIUser[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [userCounts, setUserCounts] = useState({ reportingEntities: 0, bfi: 0 });
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set());

  const toggleRow = (userId: string) => {
    const newExpanded = new Set(expandedRows);
    if (newExpanded.has(userId)) {
      newExpanded.delete(userId);
    } else {
      newExpanded.add(userId);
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

  const fetchBFIUsers = async (silent = false) => {
    try {
      if (!silent) {
        setIsLoading(true);
      } else {
        setIsRefreshing(true);
      }

      const response = await registryApi.getBFIUsers();
      setBfiUsers(response.data || []);
    } catch (error: any) {
      console.error('Failed to fetch BFI users:', error);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    fetchBFIUsers();
    fetchUserCounts();
  }, []);

  if (isLoading) {
    return (
      <PortalLayout role="REGISTRY_ADMIN" navItems={navItems}>
        <div className="max-w-6xl mx-auto space-y-6 animate-fade-in">
          <div className="text-center py-12">
            <Landmark className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4 animate-spin" />
            <p className="text-muted-foreground">Loading Bank and Financial Institutions...</p>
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
            <h1 className="text-2xl font-bold">Bank and Financial Institutions</h1>
            <p className="text-muted-foreground">View all registered Bank and Financial Institutions in the system</p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              fetchBFIUsers(true);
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
            <CardTitle>Bank and Financial Institutions List</CardTitle>
            <CardDescription>
              Total BFI Users: {bfiUsers.length}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {bfiUsers.length === 0 ? (
              <div className="text-center py-12">
                <Landmark className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
                <p className="text-muted-foreground mb-4">No Bank and Financial Institutions found</p>
                <p className="text-sm text-muted-foreground">BFI users will appear here when they register</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-12"></TableHead>
                      <TableHead>Name</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Saved KYC Data</TableHead>
                      <TableHead>Registered On</TableHead>
                      <TableHead>Details</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {bfiUsers.map((user) => {
                      const isExpanded = expandedRows.has(user.id);
                      return (
                        <React.Fragment key={user.id}>
                          <TableRow>
                            <TableCell>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-8 w-8 p-0"
                                onClick={() => toggleRow(user.id)}
                              >
                                {isExpanded ? (
                                  <ChevronUp className="h-4 w-4" />
                                ) : (
                                  <ChevronDown className="h-4 w-4" />
                                )}
                              </Button>
                            </TableCell>
                            <TableCell className="font-medium">{user.name}</TableCell>
                            <TableCell>{user.email}</TableCell>
                            <TableCell>
                              <Badge variant="outline" className="text-xs">
                                {user.savedKycCount} Saved
                              </Badge>
                            </TableCell>
                            <TableCell>{formatDateTime(user.createdAt)}</TableCell>
                            <TableCell>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => toggleRow(user.id)}
                                className="text-primary"
                              >
                                {isExpanded ? 'Hide' : 'Show'} Details
                              </Button>
                            </TableCell>
                          </TableRow>
                          {isExpanded && (
                            <TableRow key={`${user.id}-expanded`}>
                              <TableCell colSpan={6} className="bg-muted/30">
                                <div className="py-4 px-4">
                                  <Tabs defaultValue="saved" className="w-full">
                                    <TabsList className="grid w-full grid-cols-2">
                                      <TabsTrigger value="saved">Saved KYC Data ({user.savedKycCount})</TabsTrigger>
                                      <TabsTrigger value="activity">Activity Logs</TabsTrigger>
                                    </TabsList>
                                    
                                    <TabsContent value="saved" className="mt-4">
                                      {user.savedKycDetails.length === 0 ? (
                                        <div className="text-center py-8">
                                          <p className="text-muted-foreground">No saved KYC data</p>
                                        </div>
                                      ) : (
                                        <div className="space-y-4 max-h-96 overflow-y-auto">
                                          {user.savedKycDetails.map((saved) => (
                                            <Card key={saved.id}>
                                              <CardHeader>
                                                <div className="flex items-center justify-between">
                                                  <CardTitle className="text-base">KIN: {saved.kin}</CardTitle>
                                                  <div className="text-xs text-muted-foreground">
                                                    Saved: {formatDateTime(saved.savedAt)}
                                                    {saved.updatedAt !== saved.savedAt && (
                                                      <span className="ml-2">Updated: {formatDateTime(saved.updatedAt)}</span>
                                                    )}
                                                  </div>
                                                </div>
                                              </CardHeader>
                                              <CardContent>
                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                                                  {saved.kycData?.name && (
                                                    <div>
                                                      <p className="text-muted-foreground">Name</p>
                                                      <p className="font-medium">{saved.kycData.name}</p>
                                                    </div>
                                                  )}
                                                  {saved.kycData?.dateOfBirth && (
                                                    <div>
                                                      <p className="text-muted-foreground">Date of Birth</p>
                                                      <p className="font-medium">{saved.kycData.dateOfBirth}</p>
                                                    </div>
                                                  )}
                                                  {saved.kycData?.nidMasked && (
                                                    <div>
                                                      <p className="text-muted-foreground">NID (Masked)</p>
                                                      <p className="font-medium font-mono">{saved.kycData.nidMasked}</p>
                                                    </div>
                                                  )}
                                                  {saved.kycData?.address && (
                                                    <div>
                                                      <p className="text-muted-foreground">Address</p>
                                                      <p className="font-medium">{saved.kycData.address}</p>
                                                    </div>
                                                  )}
                                                  {saved.kycData?.email && (
                                                    <div>
                                                      <p className="text-muted-foreground">Email</p>
                                                      <p className="font-medium">{saved.kycData.email}</p>
                                                    </div>
                                                  )}
                                                  {saved.kycData?.phone && (
                                                    <div>
                                                      <p className="text-muted-foreground">Phone</p>
                                                      <p className="font-medium">{saved.kycData.phone}</p>
                                                    </div>
                                                  )}
                                                </div>
                                              </CardContent>
                                            </Card>
                                          ))}
                                        </div>
                                      )}
                                    </TabsContent>
                                    
                                    <TabsContent value="activity" className="mt-4">
                                      {user.activityLogs.length === 0 ? (
                                        <div className="text-center py-8">
                                          <p className="text-muted-foreground">No activity logs found</p>
                                        </div>
                                      ) : (
                                        <div className="space-y-2 max-h-96 overflow-y-auto">
                                          {user.activityLogs.map((log) => (
                                            <div key={log.id} className="flex items-start gap-3 p-3 border rounded-lg">
                                              <div className="flex-1">
                                                <div className="flex items-center gap-2 mb-1">
                                                  <Badge variant="outline" className="text-xs">
                                                    {log.action === 'BFI_VERIFY_KIN' ? 'KIN Verified' :
                                                     log.action === 'BFI_VERIFY_KIN_FAILED' ? 'KIN Verification Failed' :
                                                     log.action === 'BFI_SAVE_KYC' ? 'KYC Saved' :
                                                     log.action === 'RE_KIN_LOOKUP' ? 'KIN Lookup' : log.action}
                                                  </Badge>
                                                  <span className="text-xs text-muted-foreground">
                                                    {formatDateTime(log.timestamp)}
                                                  </span>
                                                </div>
                                                {log.metadata?.kin && (
                                                  <p className="text-xs text-muted-foreground">
                                                    KIN: <span className="font-mono">{log.metadata.kin}</span>
                                                  </p>
                                                )}
                                                {log.entityId && (
                                                  <p className="text-xs text-muted-foreground">
                                                    Entity ID: <span className="font-mono">{log.entityId}</span>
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
