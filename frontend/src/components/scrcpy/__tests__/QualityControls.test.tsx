import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { QualityControls } from '../QualityControls'
import type { ScrcpyOptions } from '@/lib/types'

const options = {
  video_codec: 'h264',
  hw_dec: 'auto',
  max_size: 0,
  bit_rate: 8_000_000,
  max_fps: 60,
} as ScrcpyOptions

describe('QualityControls sliders', () => {
  it('renders the glass sliders with their values and keeps the number inputs', () => {
    render(<QualityControls options={options} onOptionChange={() => {}} />)

    const bitrate = screen.getByRole('slider', { name: 'Video bitrate' })
    expect(bitrate).toHaveValue('8000000')
    const fps = screen.getByRole('slider', { name: 'Max FPS' })
    expect(fps).toHaveValue('60')

    // Exact numbers are still typed, per the slider docs.
    expect(screen.getByLabelText('Video bitrate in Mbps')).toHaveValue(8)
    expect(screen.getByLabelText('Max FPS value')).toHaveValue(60)
  })

  it('reports slider changes with the slider value', () => {
    const onOptionChange = vi.fn()
    render(<QualityControls options={options} onOptionChange={onOptionChange} />)

    fireEvent.change(screen.getByRole('slider', { name: 'Video bitrate' }), {
      target: { value: '12000000' },
    })
    expect(onOptionChange).toHaveBeenCalledWith('bit_rate', 12_000_000)

    fireEvent.change(screen.getByRole('slider', { name: 'Max FPS' }), {
      target: { value: '30' },
    })
    expect(onOptionChange).toHaveBeenCalledWith('max_fps', 30)
  })

  it('reports number-input changes in the original units', () => {
    const onOptionChange = vi.fn()
    render(<QualityControls options={options} onOptionChange={onOptionChange} />)

    fireEvent.change(screen.getByLabelText('Video bitrate in Mbps'), {
      target: { value: '4' },
    })
    expect(onOptionChange).toHaveBeenCalledWith('bit_rate', 4_000_000)
  })
})
