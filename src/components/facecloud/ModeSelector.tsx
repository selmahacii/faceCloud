'use client'

import { Button } from '@/components/ui/button'
import type { CloudMode } from '@/types'
import { Sparkles, Grid3x3, Layers } from 'lucide-react'

interface ModeSelectorProps {
  current: CloudMode
  onChange: (mode: CloudMode) => void
}

const modes: { value: CloudMode; label: string; icon: React.ReactNode }[] = [
  { value: 'scatter', label: 'Scatter', icon: <Sparkles className="w-4 h-4" /> },
  { value: 'wire', label: 'Wire', icon: <Grid3x3 className="w-4 h-4" /> },
  { value: 'depth', label: 'Depth', icon: <Layers className="w-4 h-4" /> },
]

export function ModeSelector({ current, onChange }: ModeSelectorProps) {
  return (
    <div className="flex gap-1 bg-black/50 rounded-lg p-1">
      {modes.map((mode) => (
        <Button
          key={mode.value}
          variant={current === mode.value ? 'default' : 'ghost'}
          size="sm"
          onClick={() => onChange(mode.value)}
          className={`gap-2 ${
            current === mode.value
              ? 'bg-primary/20 text-primary border border-primary/50'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          {mode.icon}
          <span className="hidden sm:inline">{mode.label}</span>
        </Button>
      ))}
    </div>
  )
}
