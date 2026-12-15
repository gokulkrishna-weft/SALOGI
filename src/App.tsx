import { Route, Routes } from 'react-router-dom';
import { Layout, RequireAuth } from './components/Layout';
import { MyBookings, NotFound, Notifications, Payments, Profile, Support } from './pages/Account';
import Agreement from './pages/Agreement';
import { Login, Register } from './pages/Auth';
import BookingDetail from './pages/BookingDetail';
import BookingReview from './pages/BookingReview';
import Landing from './pages/Landing';
import Payment, { Confirmed } from './pages/Payment';
import Search from './pages/Search';
import WarehouseDetail from './pages/WarehouseDetail';

const guard = (el: JSX.Element) => <RequireAuth>{el}</RequireAuth>;

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Landing />} />
        <Route path="search" element={<Search />} />
        <Route path="warehouses/:id" element={<WarehouseDetail />} />
        <Route path="login" element={<Login />} />
        <Route path="register" element={<Register />} />
        <Route path="support" element={<Support />} />
        <Route path="book/:warehouseId" element={guard(<BookingReview />)} />
        <Route path="bookings" element={guard(<MyBookings />)} />
        <Route path="bookings/:id" element={guard(<BookingDetail />)} />
        <Route path="bookings/:id/agreement" element={guard(<Agreement />)} />
        <Route path="bookings/:id/pay" element={guard(<Payment />)} />
        <Route path="bookings/:id/confirmed" element={guard(<Confirmed />)} />
        <Route path="payments" element={guard(<Payments />)} />
        <Route path="notifications" element={guard(<Notifications />)} />
        <Route path="profile" element={guard(<Profile />)} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
