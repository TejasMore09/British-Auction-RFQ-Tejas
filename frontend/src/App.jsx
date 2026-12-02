import { NavLink, Navigate, Route, Routes } from 'react-router';
import AuctionList from './pages/AuctionList';
import AuctionDetails from './pages/AuctionDetails';
import CreateRfq from './pages/CreateRfq';

export default function App() {
  return (
    <div className="layout">
      <aside className="sidebar">
        <h2 className="brand">RFQ Auctions</h2>
        <nav>
          <NavLink to="/auctions">Auctions</NavLink>
          <NavLink to="/create">Create RFQ</NavLink>
        </nav>
        <p className="hint">
          Buyers create an RFQ. Suppliers open an active auction and submit quotes. The lowest total price is ranked L1.
        </p>
      </aside>
      <main className="content">
        <Routes>
          <Route path="/auctions" element={<AuctionList />} />
          <Route path="/auctions/:id" element={<AuctionDetails />} />
          <Route path="/create" element={<CreateRfq />} />
          <Route path="*" element={<Navigate to="/auctions" />} />
        </Routes>
      </main>
    </div>
  );
}
