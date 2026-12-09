import { Navigate, Route, Routes } from 'react-router-dom';
import { LoginPage } from '../pages/Auth/LoginPage';
import { RegisterPage } from '../pages/Auth/RegisterPage';
import { HomePage } from '../pages/Home/HomePage';
import { CategoryPage } from '../pages/Menu/CategoryPage';
import { ViewMenuPage } from '../pages/Menu/ViewMenuPage';
import { OrderPage } from '../pages/Orders/OrderPage';
import { CartPage } from '../pages/Orders/CartPage';
import { ProtectedRoute } from '../components/auth/ProtectedRoute';
import { ProfilePage } from '../pages/Profile/ProfilePage';
import { AdminPage } from '../pages/Admin/AdminPage';
import { NotificationsPage } from '../pages/NotificationsPage';

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/menu" element={<ViewMenuPage />} />
      <Route path="/menu/:categorySlug" element={<CategoryPage />} />
      <Route
        path="/cart"
        element={
          <ProtectedRoute allowedRoles={['student', 'faculty']}>
            <CartPage />
          </ProtectedRoute>
        }
      />
      <Route path="/orders" element={<ProtectedRoute allowedRoles={['student', 'faculty']}><OrderPage /></ProtectedRoute>} />
      <Route path="/orders/:orderId" element={<ProtectedRoute allowedRoles={['student', 'faculty']}><OrderPage /></ProtectedRoute>} />
      <Route
        path="/profile"
        element={
          <ProtectedRoute>
            <ProfilePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/notifications"
        element={
          <ProtectedRoute>
            <NotificationsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/staff"
        element={
          <ProtectedRoute allowedRoles={['canteen_staff', 'admin']}>
            <AdminPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin"
        element={
          <ProtectedRoute allowedRoles={['admin']}>
            <AdminPage />
          </ProtectedRoute>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
