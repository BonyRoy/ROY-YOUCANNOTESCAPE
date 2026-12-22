// Hand-drawn outlines in a 100-unit cap height.
const letters = [
  'M-7 3L16 10 12 2 25 12 27 58 52 17 60 23 66 54 99 -9 94 10 109 -4 75 86 73 76 63 105 48 58 21 103 18 87 15 96 6 24 1 14 7 15Z',
  'M-8 103L9 66 -9 70 19 53 49 -4 54 4 60 0 90 105 77 91 78 99 59 84 54 64 30 69 8 97 12 84ZM39 50L51 47 48 32Z M50 46L106 36 81 46 92 47 57 57Z',
  'M-8 3L20 13 15 1 27 16 39 63 84 -9 78 12 93 -2 57 72 58 62 34 107 30 91 26 98 5 24 0 19 6 20Z',
  'M-5 20Q26 5 94 1L71 9 91 8 80 19 34 30 29 45 80 36 68 44 77 47 23 64 19 77 79 67 57 76 73 76 10 99 5 91 -6 100 3 68 -10 68 6 55 11 32Z'
]
const digits=[
 'M40 2Q78 1 64 52Q54 99 21 99Q-9 94 5 48Q16 9 40 2ZM41 24Q29 21 22 54Q15 82 27 78Q38 77 46 45Q51 21 41 24Z',
 'M-4 35L44 0 43 8 56 1 33 94 29 83 21 107 18 90 10 98 25 37 1 44 12 35Z',
 'M-2 32Q27 -7 57 5Q83 19 26 75L73 67 56 76 68 78 -6 103 0 81Q58 25 42 23L1 39 10 30Z',
 'M0 15L70 1 63 18 38 44Q86 64 0 103L9 90 -3 92Q52 60 10 56L38 25 4 33Z',
 'M29 2L42 8 19 54 40 50 53 14 66 5 57 47 79 42 54 62 44 102 39 90 27 101 34 67 -5 76 0 56Z',
 'M13 13L80 0 65 18 28 29 23 42Q102 33 0 105L6 91 -4 91Q65 49 0 64Z',
 'M72 0Q37 23 30 43Q90 24 53 83Q16 121 3 80Q-3 30 72 0ZM22 65Q15 95 39 74Q55 46 22 65Z',
 'M-5 14L77 1 67 23 14 106 16 90 4 98 43 27 0 37Z',
 'M22 51Q-9 12 49 1Q88 8 50 50Q82 89 20 100Q-17 96 22 51ZM36 39Q60 14 39 22Q25 28 36 39ZM31 63Q6 90 33 79Q48 75 31 63Z',
 'M-3 104L36 57Q-15 75 11 23Q49 -20 66 19Q71 62 -3 104ZM44 22Q31 13 23 38Q30 51 44 22Z'
]
export function showWave(number){
  const title=document.querySelector('#wave')
  const paths=[...letters,...String(number).split('').map(n=>digits[n])]
  title.setAttribute('aria-label','Wave '+number)
  title.setAttribute('viewBox',`-18 -20 ${485+70*(paths.length-5)} 142`)
  title.innerHTML=paths.map((d,i)=>{
    const x=[0,88,165,248][i] ?? 365+(i-4)*70
    return `<path fill-rule="evenodd" transform="translate(${x} ${[4,0,7,-1,2][i]??0})" d="${d}"/>`
  }).join('')
}

// Use the same brush alphabet as the wave banner.
const glyphs={
  V:letters[2],
  B:'M-4 102L12 25 -4 29 14 9Q109 -18 58 43Q108 71 5 98L13 90ZM30 41Q72 18 35 24ZM23 76Q77 55 27 60Z',
  D:'M-4 102L14 24 0 27 13 4Q151 1 8 99L14 90ZM26 70Q86 24 35 25Z',
  F:'M-4 105L10 66 -6 67 14 50 18 30 3 32 -4 17 91 0 71 12 89 11 78 22 38 29 33 46 77 38 64 48 73 49 28 64 14 99 12 88Z',
  H:'M-5 103L8 63 -6 62 12 47 23 4 28 12 40 0 32 42 55 38 69 7 74 13 88 -5 78 36 94 33 73 51 58 100 54 87 43 104 51 58 27 63 12 95 11 88Z',
  I:'M-3 103L18 10 23 15 40 -3 22 91 17 83Z',
  R:'M-4 103L12 27 0 30 13 9Q122 -18 49 57L84 102 65 92 70 102 27 65 15 97 12 87ZM31 44Q76 18 36 24Z',
  '.':'M0 99L4 80 24 74 19 96Z',
  A:letters[1], E:letters[3], O:digits[0],
  Y:'M-7 0L19 9 30 39 81 -7 70 12 83 6 40 59 24 98 21 90 9 106 18 55 0 20 8 25Z',
  U:'M6 11L30 1 20 60Q14 94 43 60L60 5 67 13 82 -5 61 74Q25 116 3 88L-3 73 3 76Z',
  C:'M84 4L73 24Q23 24 21 73L74 56 57 72 68 70Q-13 132 1 60Q14 7 84 4Z',
  N:'M-5 103L13 8 20 15 28 -1 49 57 63 5 71 12 83 -6 64 93 58 84 48 103 25 45 15 91Z',
  T:'M-7 16L91 0 77 11 88 13 54 26 32 97 30 87 16 106 28 30 -9 40 3 29Z',
  S:'M84 0L74 18 38 31 76 52 67 69 0 105 12 90 -4 95 43 61 1 42 10 23Z',
  P:'M-3 104L10 27 -2 30 16 9Q92 -16 73 32Q62 57 25 65L13 96 10 88ZM30 45Q74 17 35 25Z',
  '!':'M4 69L12 9 38 -4 17 66 12 60ZM-3 100L1 80 20 74 16 95Z'
}
export function brushText(heading,label){
  let offset=0
  const art=Array.from(label.toUpperCase(),(letter,i)=>{
    const x=offset
    offset+=({' ':40,'!':36,'.':28,I:42,V:88,O:71,A:94,E:85,T:80}[letter]??83)
    return letter===' '?'':`<path fill-rule="evenodd" transform="translate(${x} ${i%2?4:-2})" d="${glyphs[letter]}"/>`
  }).join('')
  heading.setAttribute('aria-label',label)
  heading.innerHTML=`<svg aria-hidden="true" viewBox="-24 -23 ${offset+48} 152">${art}</svg>`
}

const heading=document.querySelector('h1')
brushText(heading,heading.textContent)
