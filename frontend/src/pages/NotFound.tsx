import { Link } from 'react-router-dom'
import { PageHead } from '../components/ui'

export default function NotFound() {
  return (
    <PageHead eyebrow="Error 404 · Pruned timeline" title="This reality does not exist" lede="The TVA got here first. The branch you were looking for has been pruned.">
      <div className="row" style={{ marginTop: 'var(--s-5)' }}>
        <Link className="btn btn--gold" to="/">Return to the helix</Link>
        <Link className="btn" to="/characters">Constellation</Link>
        <Link className="btn" to="/doom">Doom</Link>
      </div>
    </PageHead>
  )
}
