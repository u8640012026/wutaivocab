"""Render the 30-second Empacotatron arrangement from Fupi's CC0 loop.

Input: stereo 16-bit PCM WAV decoded from empacotatron_loop.flac.
Output: stereo 16-bit PCM WAV. Encode as MP3 for the classroom preview.
"""
import argparse
import wave

import numpy as np


def render(input_path, output_path):
    with wave.open(input_path, "rb") as source:
        rate = source.getframerate()
        assert source.getsampwidth() == 2
        channels = source.getnchannels()
        samples = np.frombuffer(source.readframes(source.getnframes()), "<i2")
    samples = samples.reshape(-1, channels).astype(np.float64)
    if len(samples) < 32 * rate:
        raise ValueError("Expected the full 80-second Empacotatron loop")

    # The loop is 56 bars of 4/4 at 168 BPM. 20 s is the head of bar 15.
    # The finale consumes the next eight complete bars under a tempo ramp.
    ramp_seconds = 9.8
    span = 32 * 60 / 168
    time = np.arange(round(rate * ramp_seconds)) / rate
    acceleration = 2 * (span - ramp_seconds) / ramp_seconds**2
    positions = rate * (20 + time + 0.5 * acceleration * time**2)
    left = positions.astype(int)
    fraction = (positions - left)[:, None]
    accelerated = samples[left] * (1 - fraction) + samples[left + 1] * fraction

    # Strike the next downbeat, then damp its tail before the next subdivision.
    tail_frames = 10 * rate - len(accelerated)
    final_start = round((20 + span) * rate)
    final_hit = samples[final_start : final_start + tail_frames].copy()
    release = np.linspace(0, 1, tail_frames)
    final_hit *= (np.cos(np.clip((release - 0.18) / 0.82, 0, 1) * np.pi / 2) ** 2)[:, None]
    join = max(1, round(rate * 0.003))
    blend = np.linspace(0, 1, join)[:, None]
    final_hit[:join] = accelerated[-1] * (1 - blend) + final_hit[:join] * blend
    body = samples[: 20 * rate].copy()
    body[:join] *= blend
    track = np.vstack((body, accelerated, final_hit))
    assert len(track) == 30 * rate and np.max(np.abs(track[-1])) < 1
    with wave.open(output_path, "wb") as target:
        target.setparams((channels, 2, rate, 0, "NONE", "not compressed"))
        target.writeframes(np.clip(track, -32768, 32767).astype("<i2").tobytes())


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input")
    parser.add_argument("output")
    args = parser.parse_args()
    render(args.input, args.output)
