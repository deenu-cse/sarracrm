"use client";
import React from 'react';
import { useParams } from 'next/navigation';
import { HqReportsPage } from '@/components/reports/HqReportsPage';

export default function MonitoringReportsPage() {
  const { view } = useParams();
  return <HqReportsPage view={view} base="/dashboard/mnd-admin/reports" />;
}
