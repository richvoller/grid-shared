'use client';

import { useState } from 'react';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { generateGridPoints } from '@/lib/grid-utils';
import { GridPoint } from '@/types';
import dynamic from 'next/dynamic';
import { BusinessSearch } from '@/components/business-search';
import { KeywordManager } from '@/components/keyword-manager';
import { ScanCostEstimator } from '@/components/scan-cost-estimator';
import { ScheduleManager, ScanSchedule } from '@/components/keyword-manager/schedule-manager';
import { useJsApiLoader } from '@react-google-maps/api';

// Dynamic import for map to prevent SSR issues
const GridMap = dynamic(() => import('@/components/ui/map'), { ssr: false });

const libraries: ("places" | "drawing" | "geometry" | "visualization")[] = ['places'];

export default function NewGridPage() {
  const [step, setStep] = useState<1 | 2>(1);
  const [businessName, setBusinessName] = useState('');
  const [placeId, setPlaceId] = useState(''); // Need to keep this to store it for DB submission
  
  const [gridSize, setGridSize] = useState(5);
  const [pointSpacing, setPointSpacing] = useState(1000); // 1000m (1km) between points
  const [centerLat, setCenterLat] = useState(40.7128);
  const [centerLng, setCenterLng] = useState(-74.0060);
  const [keywords, setKeywords] = useState<string[]>([]);
  const [inactiveIndices, setInactiveIndices] = useState<Set<number>>(new Set());
  
  const [schedule, setSchedule] = useState<ScanSchedule>({
    frequency: 'one_off',
    timeOfDay: '09:00',
    scanImmediately: true,
  });
  const [isSaving, setIsSaving] = useState(false);

  // Load Google Maps script globally here so Autocomplete works
  const { isLoaded } = useJsApiLoader({
    id: 'google-map-script',
    googleMapsApiKey: process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || '',
    libraries // Required for autocomplete and kept stable to avoid loader conflict
  });
  
  const handleGridSizeChange = (val: number[]) => {
    setGridSize(val[0]);
    setInactiveIndices(new Set());
  };

  const handleSpacingChange = (val: number[]) => {
    setPointSpacing(val[0]);
    setInactiveIndices(new Set());
  };
  
  const points = generateGridPoints(centerLat, centerLng, gridSize, pointSpacing).map((p, i) => ({
    ...p,
    active: !inactiveIndices.has(i)
  }));

  const handlePointClick = (point: GridPoint, index: number) => {
    setInactiveIndices(prev => {
      const newSet = new Set(prev);
      if (newSet.has(index)) {
        newSet.delete(index);
      } else {
        newSet.add(index);
      }
      return newSet;
    });
  };

  const handleBusinessSelect = (business: { name: string; lat: number; lng: number; address: string; placeId: string; }) => {
    setBusinessName(business.name);
    setCenterLat(business.lat);
    setCenterLng(business.lng);
    setPlaceId(business.placeId);
    setKeywords([business.name]); // Default keyword to business name
    setStep(2);
  };

  const handleSave = async (triggerScan: boolean) => {
    if (isSaving) return; // guard against double-clicks / React StrictMode double-invocation
    if (!businessName || keywords.length === 0 || !placeId) {
      alert('Please fill out the business name and add at least one keyword.');
      return;
    }

    setIsSaving(true);
    try {
      // 1. Save the Grid
      const gridResponse = await fetch('/api/grids', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: businessName,
          placeId,
          keywords,
          gridSize,
          pointSpacing,
          schedule,
          center: { lat: centerLat, lng: centerLng },
          points
        })
      });

      const gridData = await gridResponse.json();
      
      if (!gridResponse.ok) {
        throw new Error(gridData.error || 'Failed to create grid');
      }

      // 2. Trigger immediate scan if requested via the Save & Scan button
      if (triggerScan && (schedule.scanImmediately || schedule.frequency === 'one_off')) {
        const scanResponse = await fetch('/api/scans', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            gridId: gridData.gridId,
            keywords,
            points
          })
        });

        const scanData = await scanResponse.json();

        if (!scanResponse.ok) {
          throw new Error(scanData.error || 'Failed to start scan');
        }
      }

      // Redirect to the grid details page
      window.location.href = `/grids/${gridData.gridId}`;

    } catch (error: unknown) {
      console.error('Error saving grid:', error);
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      alert(`Error: ${errorMessage}`);
      setIsSaving(false);
    }
  };

  if (!isLoaded) return <DashboardLayout><div>Loading...</div></DashboardLayout>;

  return (
    <DashboardLayout>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-100">Create New Grid</h2>
          <p className="text-slate-500">Set up a new local ranking grid to track search performance.</p>
        </div>
        {step === 2 && (
          <div className="flex gap-2">
            <Button variant="ghost" className="text-slate-400 hover:text-slate-200 hover:bg-slate-800" onClick={() => setStep(1)}>Back</Button>
            <Button variant="outline" className="border-slate-700 text-slate-300 hover:bg-slate-800 hover:text-slate-100" disabled={isSaving} onClick={() => handleSave(false)}>{isSaving ? 'Saving...' : 'Save Progress'}</Button>
            <Button className="bg-slate-100 text-slate-900 hover:bg-white" disabled={isSaving} onClick={() => handleSave(true)}>{isSaving ? 'Saving...' : 'Save & Scan'}</Button>
          </div>
        )}
      </div>

      {step === 1 ? (
        <div className="mt-12">
          <BusinessSearch onSelect={handleBusinessSelect} />
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Top Row - Configuration */}
            <div className="lg:col-span-1 space-y-6">
              <Card className="bg-slate-900 border-slate-800">
                <CardHeader>
                  <CardTitle className="text-slate-100">Business Details</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    <Label htmlFor="name">Business / Grid Name</Label>
                    <Input 
                      id="name" 
                      placeholder="e.g., Downtown Coffee Shop" 
                      value={businessName}
                      onChange={(e) => setBusinessName(e.target.value)}
                    />
                  </div>
                </CardContent>
              </Card>

              <Card className="bg-slate-900 border-slate-800">
                <CardHeader>
                  <CardTitle className="text-slate-100">Grid Configuration</CardTitle>
                  <CardDescription className="text-slate-500">Size and spacing of your grid points</CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="space-y-4">
                    <div className="flex justify-between">
                      <Label className="text-slate-300">Grid Size: {gridSize}x{gridSize}</Label>
                      <span className="text-sm text-slate-500">{gridSize * gridSize} points</span>
                    </div>
                    <Slider 
                      value={[gridSize]} 
                      min={3} 
                      max={15} 
                      step={2} // Only odd numbers for a true center
                      onValueChange={handleGridSizeChange}
                    />
                  </div>
                  
                  <div className="space-y-4">
                    <div className="flex justify-between">
                      <Label className="text-slate-300">Distance between points: {(pointSpacing / 1000).toFixed(1)}km</Label>
                    </div>
                    <Slider 
                      value={[pointSpacing]} 
                      min={100} 
                      max={5000} 
                      step={100}
                      onValueChange={handleSpacingChange}
                    />
                  </div>
                </CardContent>
              </Card>
              
              <ScheduleManager 
                schedule={schedule}
                onChange={setSchedule}
              />
            </div>

            {/* Top Row - Map */}
            <div className="lg:col-span-2 bg-slate-900 rounded-lg border border-slate-800 h-[600px] relative overflow-hidden">
              <GridMap 
                center={{ lat: centerLat, lng: centerLng }}
                points={points}
                onPointClick={handlePointClick}
                interactive={true}
              />
              
              <div className="absolute top-4 right-4 bg-slate-900/90 text-slate-200 p-2 rounded shadow-md z-10 text-sm font-medium border border-slate-700">
                Total Points: {points.filter(p => p.active).length}
              </div>
            </div>
          </div>

          {/* Bottom Row - Keywords */}
          <div className="w-full max-w-4xl mx-auto mt-4">
            <KeywordManager 
              keywords={keywords}
              onChange={setKeywords}
            />
          </div>

          {/* Estimated cost */}
          <div className="w-full max-w-4xl mx-auto">
            <ScanCostEstimator
              activePoints={points.filter(p => p.active).length}
              keywordCount={keywords.length}
            />
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
