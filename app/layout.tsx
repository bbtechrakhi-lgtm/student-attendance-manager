import './globals.css'

export const metadata = {
  title: 'Student Attendance Manager',
  description: 'Manage student attendance efficiently',
}

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}