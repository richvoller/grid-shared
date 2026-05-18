'use client';

import { useState } from 'react';
import usePlacesAutocomplete, { getGeocode, getLatLng } from 'use-places-autocomplete';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Search, MapPin } from 'lucide-react';

interface BusinessSearchProps {
  onSelect: (business: { 
    name: string; 
    lat: number; 
    lng: number; 
    address: string;
    placeId: string;
  }) => void;
}

export function BusinessSearch({ onSelect }: BusinessSearchProps) {
  const [activeTab, setActiveTab] = useState<'search' | 'url'>('search');
  const [urlInput, setUrlInput] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const {
    ready,
    value,
    suggestions: { status, data },
    setValue,
    clearSuggestions,
  } = usePlacesAutocomplete({
    requestOptions: {
      /* Define search scope here */
    },
    debounce: 300,
  });

  const handleSelect = async (val: string, mainText: string) => {
    setValue(val, false);
    clearSuggestions();
    setErrorMsg(null);

    try {
      const results = await getGeocode({ address: val });
      const { lat, lng } = await getLatLng(results[0]);
      
      onSelect({
        name: mainText || val.split(',')[0].trim(),
        address: results[0].formatted_address,
        lat,
        lng,
        placeId: results[0].place_id
      });
    } catch (error: unknown) {
      console.error('Error fetching geocode:', error);
      
      // Provide a more user-friendly error message, especially for API key issues
      const err = error as Error | string;
      if (err === 'REQUEST_DENIED' || (typeof err === 'object' && err !== null && 'message' in err && (err as Error).message.includes('REQUEST_DENIED'))) {
        setErrorMsg('Google Maps API Error: "Geocoding API" is not enabled on your API key. Please enable it in the Google Cloud Console.');
      } else {
        setErrorMsg('Failed to find the location for this business. Please try again.');
      }
    }
  };

  return (
    <Card className="w-full max-w-2xl mx-auto bg-slate-900 border-slate-800">
      <CardHeader>
        <CardTitle className="text-xl text-center text-slate-100">Select a business to track</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-col gap-3">
          <Button 
            variant={activeTab === 'search' ? 'default' : 'outline'}
            className={`w-full py-6 flex items-center gap-3 justify-start px-6 ${activeTab === 'search' ? 'bg-slate-100 text-slate-900' : 'border-slate-700 text-slate-300 hover:bg-slate-800 hover:text-slate-100'}`}
            onClick={() => setActiveTab('search')}
          >
            <Search className={`w-5 h-5 ${activeTab === 'search' ? 'text-blue-600' : 'text-blue-400'}`} />
            <span className="text-base font-normal">Search for a business on Google</span>
          </Button>

          <Button 
            variant={activeTab === 'url' ? 'default' : 'outline'}
            className={`w-full py-6 items-center gap-3 justify-start px-6 hidden ${activeTab === 'url' ? 'bg-slate-100 text-slate-900' : 'border-slate-700 text-slate-300 hover:bg-slate-800 hover:text-slate-100'}`}
            onClick={() => setActiveTab('url')}
          >
            <MapPin className={`w-5 h-5 ${activeTab === 'url' ? 'text-emerald-600' : 'text-emerald-400'}`} />
            <span className="text-base font-normal">Enter your Google Maps URL</span>
          </Button>
        </div>

        <div className="pt-4">
          {activeTab === 'search' ? (
            <div className="relative">
              <Input
                value={value}
                onChange={(e) => setValue(e.target.value)}
                disabled={!ready}
                placeholder="Type business name and location..."
                className="w-full"
              />
              {status === 'OK' && (
                <ul className="absolute z-10 w-full mt-1 bg-slate-800 border border-slate-700 rounded-md shadow-lg max-h-60 overflow-auto">
                  {data.map(({ place_id, description, structured_formatting: { main_text } }) => (
                    <li
                      key={place_id}
                      className="px-4 py-2 hover:bg-slate-700 cursor-pointer text-sm text-slate-200"
                      onClick={() => handleSelect(description, main_text)}
                    >
                      {description}
                    </li>
                  ))}
                </ul>
              )}
              {errorMsg && (
                <div className="mt-4 p-3 bg-red-500/10 text-red-400 text-sm rounded-md border border-red-500/30">
                  {errorMsg}
                </div>
              )}
            </div>
          ) : (
            <div className="hidden flex gap-2">
              <Input 
                placeholder="https://maps.google.com/..." 
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                className="flex-1"
              />
              <Button className="bg-slate-100 text-slate-900 hover:bg-white">Extract</Button>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
