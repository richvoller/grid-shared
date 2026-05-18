'use client';

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';

export type ScheduleFrequency = 'one_off' | 'daily' | 'weekly' | 'fortnightly' | 'monthly';

export interface ScanSchedule {
  frequency: ScheduleFrequency;
  dayOfWeek?: number; // 0-6 (Sun-Sat) for weekly/fortnightly
  dayOfMonth?: number; // 1-31 for monthly
  timeOfDay: string; // 'HH:mm' format
  scanImmediately: boolean;
}

interface ScheduleManagerProps {
  schedule: ScanSchedule;
  onChange: (schedule: ScanSchedule) => void;
}

const DAYS_OF_WEEK = [
  { value: '1', label: 'Monday' },
  { value: '2', label: 'Tuesday' },
  { value: '3', label: 'Wednesday' },
  { value: '4', label: 'Thursday' },
  { value: '5', label: 'Friday' },
  { value: '6', label: 'Saturday' },
  { value: '0', label: 'Sunday' },
];

const TIME_OPTIONS = Array.from({ length: 24 }).map((_, i) => {
  const hour = i.toString().padStart(2, '0');
  return { value: `${hour}:00`, label: `${hour}:00` };
});

export function ScheduleManager({ schedule, onChange }: ScheduleManagerProps) {
  const updateField = <K extends keyof ScanSchedule>(field: K, value: ScanSchedule[K]) => {
    onChange({ ...schedule, [field]: value });
  };

  return (
    <Card className="bg-slate-900 border-slate-800">
      <CardHeader>
        <CardTitle className="text-slate-100">Scan Schedule</CardTitle>
        <CardDescription className="text-slate-500">Configure how often this grid should be scanned.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-4">
          <div className="space-y-2">
            <Label className="text-slate-300">Frequency</Label>
            <Select 
              value={schedule.frequency} 
              onValueChange={(val: ScheduleFrequency) => updateField('frequency', val)}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select frequency" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="one_off">One-off Scan</SelectItem>
                <SelectItem value="daily">Daily</SelectItem>
                <SelectItem value="weekly">Weekly</SelectItem>
                <SelectItem value="fortnightly">Fortnightly</SelectItem>
                <SelectItem value="monthly">Monthly</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {schedule.frequency !== 'one_off' && (
            <div className="grid grid-cols-2 gap-4 pt-2 border-t">
              {(schedule.frequency === 'weekly' || schedule.frequency === 'fortnightly') && (
                <div className="space-y-2">
                  <Label>Day of Week</Label>
                  <Select 
                    value={schedule.dayOfWeek?.toString() || '1'} 
                    onValueChange={(val) => updateField('dayOfWeek', parseInt(val))}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select day" />
                    </SelectTrigger>
                    <SelectContent>
                      {DAYS_OF_WEEK.map(day => (
                        <SelectItem key={day.value} value={day.value}>{day.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {schedule.frequency === 'monthly' && (
                <div className="space-y-2">
                  <Label>Day of Month</Label>
                  <Select 
                    value={schedule.dayOfMonth?.toString() || '1'} 
                    onValueChange={(val) => updateField('dayOfMonth', parseInt(val))}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select date" />
                    </SelectTrigger>
                    <SelectContent>
                      {Array.from({ length: 31 }).map((_, i) => (
                        <SelectItem key={i + 1} value={(i + 1).toString()}>
                          {i + 1}{i + 1 === 1 || i + 1 === 21 || i + 1 === 31 ? 'st' : i + 1 === 2 || i + 1 === 22 ? 'nd' : i + 1 === 3 || i + 1 === 23 ? 'rd' : 'th'}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div className="space-y-2">
                <Label>Time of Day</Label>
                <Select 
                  value={schedule.timeOfDay} 
                  onValueChange={(val) => updateField('timeOfDay', val)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select time" />
                  </SelectTrigger>
                  <SelectContent>
                    {TIME_OPTIONS.map(time => (
                      <SelectItem key={time.value} value={time.value}>{time.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}

          {schedule.frequency !== 'one_off' && (
            <div className="flex items-center space-x-2 pt-2">
              <Checkbox 
                id="scan-immediately" 
                checked={schedule.scanImmediately}
                onCheckedChange={(checked) => updateField('scanImmediately', checked === true)}
              />
              <Label htmlFor="scan-immediately" className="text-sm font-normal cursor-pointer">
                Perform first scan immediately
              </Label>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
