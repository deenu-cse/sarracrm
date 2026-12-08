"use client";
import React from 'react';
import { useParams } from 'next/navigation';
import { HqReportsPage } from '@/components/reports/HqReportsPage';

export default function AdminReportsPage() {
  const { view } = useParams();
  return <HqReportsPage view={view} base="/dashboard/admin/reports" projectHref={(id) => `/dashboard/admin/projects/${id}`} />;
}
