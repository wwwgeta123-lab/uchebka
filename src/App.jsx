import { Routes, Route } from "react-router-dom";
import SiteLayout from "./components/SiteLayout.jsx";
import Home from "./pages/Home.jsx";
import Catalog from "./pages/Catalog.jsx";
import Room from "./pages/Room.jsx";
import About from "./pages/About.jsx";
import Contacts from "./pages/Contacts.jsx";
import Booking from "./pages/Booking.jsx";
import Tournaments from "./pages/Tournaments.jsx";
import Tournament from "./pages/Tournament.jsx";
import Bar from "./pages/Bar.jsx";
import Login from "./pages/Login.jsx";
import Register from "./pages/Register.jsx";
import NotFound from "./pages/NotFound.jsx";
import AccountLayout from "./pages/account/AccountLayout.jsx";
import AccountOverview from "./pages/account/AccountOverview.jsx";
import AccountBookings from "./pages/account/AccountBookings.jsx";
import AccountBonus from "./pages/account/AccountBonus.jsx";
import AccountProfile from "./pages/account/AccountProfile.jsx";
import AdminLogin from "./pages/admin/AdminLogin.jsx";
import AdminLayout from "./pages/admin/AdminLayout.jsx";
import Overview from "./pages/admin/Overview.jsx";
import Bookings from "./pages/admin/Bookings.jsx";
import Messages from "./pages/admin/Messages.jsx";
import Halls from "./pages/admin/Halls.jsx";
import Users from "./pages/admin/Users.jsx";
import TournamentsAdmin from "./pages/admin/Tournaments.jsx";

export default function App() {
  return (
    <Routes>
      <Route element={<SiteLayout />}>
        <Route index element={<Home />} />
        <Route path="catalog" element={<Catalog />} />
        <Route path="catalog/:slug" element={<Room />} />
        <Route path="booking" element={<Booking />} />
        <Route path="tournaments" element={<Tournaments />} />
        <Route path="tournaments/:slug" element={<Tournament />} />
        <Route path="bar" element={<Bar />} />
        <Route path="about" element={<About />} />
        <Route path="contacts" element={<Contacts />} />
        <Route path="account" element={<AccountLayout />}>
          <Route index element={<AccountOverview />} />
          <Route path="bookings" element={<AccountBookings />} />
          <Route path="bonus" element={<AccountBonus />} />
          <Route path="profile" element={<AccountProfile />} />
        </Route>
        <Route path="*" element={<NotFound />} />
      </Route>

      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />

      <Route path="/admin/login" element={<AdminLogin />} />
      <Route path="/admin" element={<AdminLayout />}>
        <Route index element={<Overview />} />
        <Route path="bookings" element={<Bookings />} />
        <Route path="users" element={<Users />} />
        <Route path="tournaments" element={<TournamentsAdmin />} />
        <Route path="messages" element={<Messages />} />
        <Route path="halls" element={<Halls />} />
      </Route>
    </Routes>
  );
}
