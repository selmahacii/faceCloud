'use client'

import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Download, FileJson, FileSpreadsheet, Box } from 'lucide-react'

interface ExportMenuProps {
  sessionId: string
  onExport: (sessionId: string, format: 'json' | 'csv' | 'ply') => void
}

export function ExportMenu({ sessionId, onExport }: ExportMenuProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2">
          <Download className="h-4 w-4" />
          Export
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={() => onExport(sessionId, 'ply')}>
          <Box className="mr-2 h-4 w-4" />
          PLY (3D Point Cloud)
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => onExport(sessionId, 'json')}>
          <FileJson className="mr-2 h-4 w-4" />
          JSON
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => onExport(sessionId, 'csv')}>
          <FileSpreadsheet className="mr-2 h-4 w-4" />
          CSV
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
