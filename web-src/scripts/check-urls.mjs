import assert from 'node:assert/strict'
import { parseYouTubeUrl, playlistOEmbedUrl } from '../src/lib/youtube.js'

assert.deepEqual(parseYouTubeUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ'), { type: 'video', id: 'dQw4w9WgXcQ' })
assert.deepEqual(parseYouTubeUrl('https://youtu.be/dQw4w9WgXcQ?t=42'), { type: 'video', id: 'dQw4w9WgXcQ' })
assert.deepEqual(parseYouTubeUrl('youtube.com/shorts/dQw4w9WgXcQ'), { type: 'video', id: 'dQw4w9WgXcQ' })
assert.deepEqual(parseYouTubeUrl('https://www.youtube.com/embed/dQw4w9WgXcQ'), { type: 'video', id: 'dQw4w9WgXcQ' })
assert.deepEqual(parseYouTubeUrl('https://www.youtube.com/playlist?list=PL123abc'), { type: 'playlist', id: 'PL123abc' })
assert.deepEqual(parseYouTubeUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=PL123abc'), { type: 'video', id: 'dQw4w9WgXcQ' })
assert.equal(parseYouTubeUrl('https://example.com/watch?v=dQw4w9WgXcQ'), null)
assert.equal(parseYouTubeUrl('not a url'), null)
assert.equal(parseYouTubeUrl(''), null)

assert.equal(
  playlistOEmbedUrl('PL0bXuD95hSlMVCoelXm7g6Nzi9IN4kNej'),
  'https://www.youtube.com/oembed?url=https%3A%2F%2Fwww.youtube.com%2Fplaylist%3Flist%3DPL0bXuD95hSlMVCoelXm7g6Nzi9IN4kNej&format=json',
)

console.log('parseYouTubeUrl: all checks passed')
