import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import { createBrowserRouter, RouterProvider } from 'react-router-dom'
import UploadPage from './pages/UploadPage'
import CandidatePage from './pages/CandidatePage'
import JobGenPage from './pages/JobGenPage'
import AboutPage from './pages/AboutPage'
import HomePage from './pages/HomePage'
import ComparePage from './pages/ComparePage'
import JobDetailPage from './pages/JobDetailPage.jsx';
import AllJobsPage from './pages/AllJobsPage.jsx';
import AllCandPage from './pages/AllCandPage.jsx';


const router = createBrowserRouter([
  { path: '/', element: <HomePage/> },
  { path: '/cv-parser', element: <UploadPage /> },
  { path: '/candidate/:id', element: <CandidatePage /> },
  { path: '/job', element: <JobGenPage /> },
  { path: '/compare', element: <ComparePage /> },
  { path: '/about', element: <AboutPage/> },
  { path: '/jobdetail/:jobId', element: <JobDetailPage /> },
  { path: '/jobs', element: <AllJobsPage /> },  
  { path: '/applicants', element: <AllCandPage /> },  
]);

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <RouterProvider router={router} />
  </React.StrictMode>
);
