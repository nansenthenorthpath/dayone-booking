import { type ReactNode, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Button } from './Button';

interface Props {
  code: string;
  title: string;
  message: ReactNode;
}

export function StatusPage({ code, title, message }: Props) {
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    document.title = `${title} · Resource Booking`;
    return () => {
      document.title = 'Resource Booking';
    };
  }, [title]);

  return (
    <section className="status-page">
      <p className="status-code mono">{code}</p>
      <h1>{title}</h1>
      <p className="muted">{message}</p>
      <p className="subtle mono">{location.pathname}</p>
      <div className="form-actions">
        <Link className="btn btn-primary" to="/">
          Back to resources
        </Link>
        <Button variant="secondary" onClick={() => navigate(-1)}>
          Go back
        </Button>
      </div>
    </section>
  );
}

export const NotFoundPage = () => (
  <StatusPage code="404" title="Page not found" message="The address may be mistyped, or the page was moved." />
);

export const ForbiddenPage = () => (
  <StatusPage code="403" title="Admins only" message="Your account cannot open this page. Ask an administrator if you need access." />
);
