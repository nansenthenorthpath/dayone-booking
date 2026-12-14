import { type ReactNode, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Button, linkButton } from './Button';

interface Props {
  code: string;
  title: string;
  message: ReactNode;
}

export function StatusPage({ code, title, message }: Props) {
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    document.title = `${title} · DayOne`;
    return () => {
      document.title = 'DayOne';
    };
  }, [title]);

  return (
    <section className="mx-auto mt-16 flex max-w-md flex-col items-start gap-3 px-4">
      <p className="font-mono text-xl text-accent">{code}</p>
      <h1 className="text-xl font-semibold">{title}</h1>
      <p className="text-fg-muted">{message}</p>
      <p className="font-mono text-xs text-(--fg-subtle)">{location.pathname}</p>
      <div className="flex gap-2">
        <Link className={linkButton({ variant: 'primary' })} to="/">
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
