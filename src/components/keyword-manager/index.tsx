'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Plus, Trash2 } from 'lucide-react';

interface KeywordManagerProps {
  keywords: string[];
  onChange: (keywords: string[]) => void;
}

export function KeywordManager({ keywords, onChange }: KeywordManagerProps) {
  const [inputValue, setInputValue] = useState('');
  const [bulkInput, setBulkInput] = useState('');
  const [isBulkOpen, setIsBulkOpen] = useState(false);

  const handleAddKeyword = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && inputValue.trim()) {
      e.preventDefault();
      addKeyword(inputValue.trim());
      setInputValue('');
    }
  };

  const addKeyword = (keyword: string) => {
    if (!keywords.includes(keyword)) {
      onChange([...keywords, keyword]);
    }
  };

  const removeKeyword = (keywordToRemove: string) => {
    onChange(keywords.filter(k => k !== keywordToRemove));
  };

  const handleBulkAdd = () => {
    if (!bulkInput.trim()) return;
    
    // Split by newline, clean up, and filter out empty strings and duplicates
    const newKeywords = bulkInput
      .split('\n')
      .map(k => k.trim())
      .filter(k => k !== '')
      .filter(k => !keywords.includes(k)); // Don't add if already exists
      
    if (newKeywords.length > 0) {
      onChange([...keywords, ...newKeywords]);
    }
    
    setBulkInput('');
    setIsBulkOpen(false);
  };

  return (
    <Card className="bg-[#05071f] border-0 rounded-2xl shadow-none">
      <CardHeader className="pb-4">
        <CardTitle className="text-xl font-bold text-white">Choose your keywords</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex gap-4 items-center">
          <div className="relative flex-1">
            <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
              <Plus className="h-5 w-5 text-[#8892b0]" />
            </div>
            <Input 
              type="text" 
              placeholder="Input a keyword and press enter" 
              className="pl-10 h-12 bg-transparent border-[#2e3b6a] rounded-lg text-white placeholder:text-[#6a759b] focus-visible:ring-1 focus-visible:ring-[#4478ff] focus-visible:border-[#4478ff] transition-all"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={handleAddKeyword}
            />
          </div>
          
          <Dialog open={isBulkOpen} onOpenChange={setIsBulkOpen}>
            <DialogTrigger asChild>
              <Button variant="ghost" className="text-[#8892b0] hover:text-white hover:bg-white/5 h-12 px-2 font-normal text-base">
                Bulk add
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[425px] bg-[#0b112c] border-[#1e2950] text-white">
              <DialogHeader>
                <DialogTitle>Bulk Add Keywords</DialogTitle>
                <p className="text-sm text-[#8892b0]">
                  Paste your keywords below. Enter one keyword per line, no commas required.
                </p>
              </DialogHeader>
              <div className="grid gap-4 py-4">
                <Textarea 
                  placeholder={`seo company\nseo company near me\nbest seo company`}
                  className="min-h-[200px] bg-[#05071f] border-[#1e2950] text-white placeholder:text-[#6a759b] focus-visible:ring-[#4478ff]"
                  value={bulkInput}
                  onChange={(e) => setBulkInput(e.target.value)}
                />
              </div>
              <DialogFooter>
                <Button variant="outline" className="border-[#1e2950] text-[#8892b0] hover:bg-white/5 hover:text-white" onClick={() => setIsBulkOpen(false)}>Cancel</Button>
                <Button onClick={handleBulkAdd} className="bg-[#4478ff] hover:bg-[#3461db] text-white">Add Keywords</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>

        <div className="space-y-3 pt-2">
          {keywords.length === 0 ? (
            <div className="text-center py-6 text-[#6a759b] text-sm">
              No keywords added yet. Add at least one keyword to track.
            </div>
          ) : (
            keywords.map((keyword, index) => (
              <div 
                key={`${keyword}-${index}`} 
                className="flex items-center justify-between bg-[#0f1535] border border-transparent rounded-lg p-3 group hover:border-[#1e2950] transition-colors"
              >
                <span className="text-sm font-medium text-white">{keyword}</span>
                <button 
                  onClick={() => removeKeyword(keyword)}
                  className="text-[#6a759b] hover:text-white transition-colors opacity-70 group-hover:opacity-100"
                  aria-label="Remove keyword"
                >
                  <Trash2 className="h-5 w-5" />
                </button>
              </div>
            ))
          )}
        </div>
      </CardContent>
    </Card>
  );
}
