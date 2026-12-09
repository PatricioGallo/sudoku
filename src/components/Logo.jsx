// Logo: una caja de sudoku de 3x3 donde las letras de SUDOKAZO caen como fichas.
const TILES = ['S', 'U', 'D', 'O', 'K', 'A', 'Z', 'O', '9']
const LETTERS = 8

export default function Logo({ size = 'big' }) {
  return (
    <div className={`logo logo-${size}`} aria-label="Sudokazo" role="img">
      {TILES.map((t, i) => (
        <span key={i} className={i < LETTERS ? 'tile letter' : 'tile digit'} style={{ '--i': i }}>
          {t}
        </span>
      ))}
    </div>
  )
}
