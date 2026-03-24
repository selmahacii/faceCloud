'use client'

import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Circle, Square, Loader2 } from 'lucide-react'

interface RecordingControlsProps {
  isRecording: boolean
  framesSaved: number
  isSaving?: boolean
  onStart: () => void
  onStop: () => void
}

export function RecordingControls({
  isRecording,
  framesSaved,
  isSaving,
  onStart,
  onStop,
}: RecordingControlsProps) {
  return (
    <div className="flex items-center gap-4">
      {isRecording && (
        <Badge variant="outline" className="bg-red-950/50 border-red-500/50 text-red-400">
          <Circle className="w-3 h-3 mr-1 fill-red-500 animate-pulse" />
          REC
        </Badge>
      )}

      {framesSaved > 0 && (
        <span className="text-xs text-muted-foreground font-mono">
          {framesSaved.toLocaleString()} frames
        </span>
      )}

      {isSaving ? (
        <Button disabled variant="outline" className="gap-2">
          <Loader2 className="w-4 h-4 animate-spin" />
          Saving...
        </Button>
      ) : isRecording ? (
        <Button
          onClick={onStop}
          variant="destructive"
          className="gap-2"
        >
          <Square className="w-4 h-4" />
          Stop Recording
        </Button>
      ) : (
        <Button
          onClick={onStart}
          variant="outline"
          className="gap-2 bg-green-950/50 border-green-500/50 hover:bg-green-900/50"
        >
          <Circle className="w-4 h-4 fill-green-500" />
          Start Recording
        </Button>
      )}
    </div>
  )
}
