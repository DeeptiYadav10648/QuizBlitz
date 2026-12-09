import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import Navbar from '../components/common/Navbar.jsx';
import Card from '../components/common/Card.jsx';
import Button from '../components/common/Button.jsx';

export default function NotFound() {
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="flex flex-1 items-center justify-center px-4 py-12 text-center">
        <Card className="max-w-md space-y-4 p-8">
          <Compass className="mx-auto h-12 w-12 text-violet-300" />
          <h1 className="font-display text-3xl font-bold text-white">Page Not Found</h1>
          <p className="text-sm text-slate-300">
            That arena route does not exist. Jump back to the PIN entry screen or your host
            dashboard.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link to="/">
              <Button>Enter Game PIN</Button>
            </Link>
            <Link to="/host/quizzes">
              <Button variant="secondary">Host Dashboard</Button>
            </Link>
          </div>
        </Card>
      </main>
    </div>
  );
}
