'use client';

import { useState, useEffect, use } from 'react';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { generateGridPoints } from '@/lib/grid-utils';
import { GridPoint } from '@/types';
import dynamic from 'next/dynamic';
import { KeywordManager } from '@/components/keyword-manager';
import { ScheduleManager, ScanSchedule } from '@/components/keyword-manager/schedule-manager';
import { useJsApiLoader } from '@react-google-maps/api';

// Dynamic import for map to prevent SSR issues
const GridMap = dynamic(() => import('@/components/ui/map'), { ssr: false });

const libraries: ("places" | "drawing" | "geometry" | "visualization")[] = ['places'];

export default function EditGridPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const gridId = resolvedParams.id;

  const [isLoading, setIsLoading] = useState(true);
  
  const [businessName, setBusinessName] = useState('');
  const [placeId, setPlaceId] = useState(''); 
  const [gridSize, setGridSize] = useState(5);
  const [pointSpacing, setPointSpacing] = useState(1000); 
  const [centerLat, setCenterLat] = useState(40.7128);
  const [centerLng, setCenterLng] = useState(-74.0060);
  const [keywords, setKeywords] = useState<string[]>([]);
  const [inactiveIndices, setInactiveIndices] = useState<Set<number>>(new Set());
  
  const [schedule, setSchedule] = useState<ScanSchedule>({
    frequency: 'one_off',
    timeOfDay: '09:00',
    scanImmediately: false,
  });

  // Load Google Maps script globally here so Autocomplete works
  const { isLoaded } = useJsApiLoader({
    id: 'google-map-script',
    googleMapsApiKey: process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || '',
    libraries // Required for autocomplete and kept stable to avoid loader conflict
  });

  useEffect(() => {
    const fetchGrid = async () => {
      try {
        const response = await fetch(`/api/grids/${gridId}`);
        const data = await response.json();

        if (response.ok && data.grid) {
          const g = data.grid;
          setBusinessName(g.name);
          setPlaceId(g.place_id || '');
          setKeywords(g.keywords || []);
          setGridSize(g.grid_size);
          setPointSpacing(g.radius_meters);
          setCenterLat(g.center_lat);
          setCenterLng(g.center_lng);
          
          if (g.schedule) {
            setSchedule({
              frequency: g.schedule.frequency || 'one_off',
              timeOfDay: g.schedule.timeOfDay || '09:00',
              dayOfWeek: g.schedule.dayOfWeek,
              dayOfMonth: g.schedule.dayOfMonth,
              scanImmediately: false // Reset this for edit mode
            });
          }

          // Restore inactive points
          if (g.points) {
            const inactive = new Set<number>();
            g.points.forEach((p: { active?: boolean }, i: number) => {
              if (p.active === false) {
                inactive.add(i);
              }
            });
            setInactiveIndices(inactive);
          }
        }
      } catch (error) {
        console.error('Failed to load grid:', error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchGrid();
  }, [gridId]);
  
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

  const handleUpdate = async () => {
    if (!businessName || keywords.length === 0 || !placeId) {
      alert('Please fill out the business name and add at least one keyword.');
      return;
    }

    try {
      // Update the Grid
      const gridResponse = await fetch(`/api/grids/${gridId}`, {
        method: 'PUT',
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
        throw new Error(gridData.error || 'Failed to update grid');
      }

      // Redirect back to the grid details page
      window.location.href = `/grids/${gridId}`;

    } catch (error: unknown) {
      console.error('Error updating grid:', error);
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      alert(`Error: ${errorMessage}`);
    }
  };

  if (!isLoaded || isLoading) return <DashboardLayout><div>Loading...</div></DashboardLayout>;

  return (
    <DashboardLayout>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-100">Edit Grid</h2>
          <p className="text-slate-500">Update your tracking grid settings and keywords.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" className="border-slate-700 text-slate-300 hover:bg-slate-800 hover:text-slate-100" onClick={() => window.location.href = `/grids/${gridId}`}>Cancel</Button>
          <Button className="bg-slate-100 text-slate-900 hover:bg-white" onClick={handleUpdate}>Update Grid</Button>
        </div>
      </div>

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
      </div>
    </DashboardLayout>
  );
}
