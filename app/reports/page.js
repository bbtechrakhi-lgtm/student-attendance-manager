'use client'

import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import Header from '@/components/Header'
import ProtectedRoute from '@/components/ProtectedRoute'

export default function ReportsPage() {
  const [students, setStudents] = useState([])
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedMonth, setSelectedMonth] = useState('')
  const [selectedYear, setSelectedYear] = useState('')
  const [reportData, setReportData] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    // Set default month and year to current
    const now = new Date()
    setSelectedMonth(String(now.getMonth() + 1).padStart(2, '0'))
    setSelectedYear(String(now.getFullYear()))
    
    fetchStudents()
  }, [])

  useEffect(() => {
    if (selectedMonth && selectedYear && students.length > 0) {
      generateReport()
    }
  }, [selectedMonth, selectedYear, students])

  const fetchStudents = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      
      if (!user) return

      const { data, error } = await supabase
        .from('students')
        .select('*')
        .eq('user_id', user.id)
        .order('name')

      if (error) throw error

      setStudents(data || [])
    } catch (error) {
      console.error('Error fetching students:', error)
    }
  }

  const generateReport = async () => {
    try {
      setLoading(true)
      setError('')
      
      const { data: { user } } = await supabase.auth.getUser()
      
      if (!user) return

      // Calculate date range for selected month
      const startDate = `${selectedYear}-${selectedMonth.padStart(2, '0')}-01`
      const lastDay = new Date(selectedYear, parseInt(selectedMonth), 0).getDate()
      const endDate = `${selectedYear}-${selectedMonth.padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`

      // Fetch all attendance records for the month
      const { data: attendanceData, error: attendanceError } = await supabase
        .from('attendance')
        .select('*')
        .eq('user_id', user.id)
        .gte('date', startDate)
        .lte('date', endDate)

      if (attendanceError) throw attendanceError

      // Calculate total working days (unique dates with attendance records)
      const uniqueDates = new Set(attendanceData?.map(a => a.date) || [])
      const workingDays = uniqueDates.size

      // Generate report for each student
      const reports = students.map(student => {
        const studentAttendance = attendanceData?.filter(
          a => a.student_id === student.id
        ) || []

        const presentDays = studentAttendance.filter(
          a => a.status === 'present'
        ).length

        const absentDays = studentAttendance.filter(
          a => a.status === 'absent'
        ).length

        const attendancePercentage = workingDays > 0 
          ? ((presentDays / workingDays) * 100).toFixed(1)
          : '0.0'

        return {
          ...student,
          presentDays,
          absentDays,
          totalDays: workingDays,
          attendancePercentage
        }
      })

      setReportData(reports)

    } catch (error) {
      console.error('Error generating report:', error)
      setError('Failed to generate report')
    } finally {
      setLoading(false)
    }
  }

  const filteredReports = reportData.filter(report =>
    report.name.toLowerCase().includes(searchTerm.toLowerCase())
  )

  const downloadCSV = () => {
    if (filteredReports.length === 0) {
      alert('No data to download')
      return
    }

    const monthName = monthNames[parseInt(selectedMonth) - 1]
    
    // CSV Header
    const headers = ['#', 'Student Name', 'Roll Number', 'Class', 'Present Days', 'Absent Days', 'Total Working Days', 'Attendance %']
    
    // CSV Rows
    const rows = filteredReports.map((report, index) => [
      index + 1,
      report.name,
      report.roll_number || '-',
      report.class || '-',
      report.presentDays,
      report.absentDays,
      report.totalDays,
      report.attendancePercentage + '%'
    ])

    // Combine headers and rows
    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.join(','))
    ].join('\n')

    // Create blob and download
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const link = document.createElement('a')
    const url = URL.createObjectURL(blob)
    
    link.setAttribute('href', url)
    link.setAttribute('download', `Attendance_Report_${monthName}_${selectedYear}.csv`)
    link.style.visibility = 'hidden'
    
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  const downloadPDF = () => {
    if (filteredReports.length === 0) {
      alert('No data to download')
      return
    }

    const monthName = monthNames[parseInt(selectedMonth) - 1]
    
    // Create a new window for printing
    const printWindow = window.open('', '', 'width=800,height=600')
    
    const htmlContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Attendance Report - ${monthName} ${selectedYear}</title>
        <style>
          body {
            font-family: Arial, sans-serif;
            padding: 20px;
            color: #333;
          }
          h1 {
            text-align: center;
            color: #2563eb;
            margin-bottom: 10px;
          }
          .subtitle {
            text-align: center;
            color: #666;
            margin-bottom: 30px;
          }
          table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 20px;
          }
          th, td {
            border: 1px solid #ddd;
            padding: 12px;
            text-align: left;
          }
          th {
            background-color: #2563eb;
            color: white;
            font-weight: bold;
          }
          tr:nth-child(even) {
            background-color: #f9fafb;
          }
          tr:hover {
            background-color: #f3f4f6;
          }
          .text-center {
            text-align: center;
          }
          .green { color: #059669; font-weight: bold; }
          .yellow { color: #d97706; font-weight: bold; }
          .red { color: #dc2626; font-weight: bold; }
          .footer {
            margin-top: 30px;
            text-align: center;
            color: #666;
            font-size: 12px;
          }
          @media print {
            body { padding: 0; }
          }
        </style>
      </head>
      <body>
        <h1>Student Attendance Report</h1>
        <p class="subtitle">${monthName} ${selectedYear}</p>
        
        <table>
          <thead>
            <tr>
              <th class="text-center">#</th>
              <th>Student Name</th>
              <th>Roll Number</th>
              <th>Class</th>
              <th class="text-center">Present</th>
              <th class="text-center">Absent</th>
              <th class="text-center">Total Days</th>
              <th class="text-center">Attendance %</th>
            </tr>
          </thead>
          <tbody>
            ${filteredReports.map((report, index) => {
              const percentage = parseFloat(report.attendancePercentage)
              const colorClass = percentage >= 75 ? 'green' : percentage >= 50 ? 'yellow' : 'red'
              
              return `
                <tr>
                  <td class="text-center">${index + 1}</td>
                  <td>${report.name}</td>
                  <td>${report.roll_number || '-'}</td>
                  <td>${report.class || '-'}</td>
                  <td class="text-center">${report.presentDays}</td>
                  <td class="text-center">${report.absentDays}</td>
                  <td class="text-center">${report.totalDays}</td>
                  <td class="text-center ${colorClass}">${report.attendancePercentage}%</td>
                </tr>
              `
            }).join('')}
          </tbody>
        </table>
        
        <div class="footer">
          <p>Generated on ${new Date().toLocaleDateString()} | Total Students: ${filteredReports.length}</p>
          <p>Student Attendance Manager</p>
        </div>
        
        <script>
          window.onload = function() {
            window.print();
            window.onafterprint = function() {
              window.close();
            }
          }
        </script>
      </body>
      </html>
    `
    
    printWindow.document.write(htmlContent)
    printWindow.document.close()
  }

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ]

  const years = Array.from({ length: 5 }, (_, i) => new Date().getFullYear() - i)

  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-gray-100">
        <Header />
        
        <div className="container mx-auto px-4 py-8">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-3xl font-bold text-gray-800">Attendance Reports</h2>
            
            {/* Download Buttons */}
            {filteredReports.length > 0 && (
              <div className="flex gap-2">
                <button
                  onClick={downloadCSV}
                  className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg font-semibold transition flex items-center gap-2"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                  Download CSV
                </button>
                <button
                  onClick={downloadPDF}
                  className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg font-semibold transition flex items-center gap-2"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                  </svg>
                  Download PDF
                </button>
              </div>
            )}
          </div>

          {error && (
            <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4">
              {error}
            </div>
          )}

          {/* Filters */}
          <div className="bg-white rounded-lg shadow-lg p-6 mb-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Search */}
              <div>
                <label className="block text-gray-700 font-medium mb-2">Search Student</label>
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Enter student name..."
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* Month Selector */}
              <div>
                <label className="block text-gray-700 font-medium mb-2">Select Month</label>
                <select
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {monthNames.map((month, index) => (
                    <option key={index} value={String(index + 1).padStart(2, '0')}>
                      {month}
                    </option>
                  ))}
                </select>
              </div>

              {/* Year Selector */}
              <div>
                <label className="block text-gray-700 font-medium mb-2">Select Year</label>
                <select
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {years.map(year => (
                    <option key={year} value={year}>
                      {year}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="mt-4 text-center">
              <p className="text-gray-600">
                Showing report for: <span className="font-semibold text-gray-800">
                  {monthNames[parseInt(selectedMonth) - 1]} {selectedYear}
                </span>
              </p>
            </div>
          </div>

          {/* Report Table */}
          <div className="bg-white rounded-lg shadow-lg overflow-hidden">
            {loading ? (
              <div className="text-center py-12">
                <div className="animate-spin rounded-full h-12 w-12 border-b-4 border-blue-600 mx-auto"></div>
                <p className="mt-4 text-gray-600">Generating report...</p>
              </div>
            ) : students.length === 0 ? (
              <div className="text-center py-12">
                <svg className="w-16 h-16 text-gray-400 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                <p className="text-gray-600 text-lg">No students found</p>
                <p className="text-gray-500 mt-2">Add students to generate reports</p>
              </div>
            ) : filteredReports.length === 0 ? (
              <div className="text-center py-12">
                <p className="text-gray-600 text-lg">No students found matching "{searchTerm}"</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50 border-b">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">#</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Student Name</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Roll Number</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Class</th>
                      <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">Present Days</th>
                      <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">Absent Days</th>
                      <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">Total Working Days</th>
                      <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">Attendance %</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {filteredReports.map((report, index) => (
                      <tr key={report.id} className="hover:bg-gray-50">
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{index + 1}</td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{report.name}</td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{report.roll_number || '-'}</td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{report.class || '-'}</td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-center">
                          <span className="px-3 py-1 rounded-full bg-green-100 text-green-800 font-semibold">
                            {report.presentDays}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-center">
                          <span className="px-3 py-1 rounded-full bg-red-100 text-red-800 font-semibold">
                            {report.absentDays}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-center">
                          <span className="px-3 py-1 rounded-full bg-blue-100 text-blue-800 font-semibold">
                            {report.totalDays}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-center">
                          <span className={`px-3 py-1 rounded-full font-semibold ${
                            parseFloat(report.attendancePercentage) >= 75
                              ? 'bg-green-100 text-green-800'
                              : parseFloat(report.attendancePercentage) >= 50
                              ? 'bg-yellow-100 text-yellow-800'
                              : 'bg-red-100 text-red-800'
                          }`}>
                            {report.attendancePercentage}%
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                
                <div className="bg-gray-50 px-6 py-3 border-t">
                  <p className="text-sm text-gray-700">
                    Total Students: <span className="font-semibold">{filteredReports.length}</span>
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Summary Stats */}
          {filteredReports.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mt-6">
              <div className="bg-white rounded-lg shadow p-4 text-center">
                <p className="text-gray-600 text-sm mb-1">Average Attendance</p>
                <p className="text-2xl font-bold text-blue-600">
                  {(filteredReports.reduce((sum, r) => sum + parseFloat(r.attendancePercentage), 0) / filteredReports.length).toFixed(1)}%
                </p>
              </div>
              <div className="bg-white rounded-lg shadow p-4 text-center">
                <p className="text-gray-600 text-sm mb-1">Above 75%</p>
                <p className="text-2xl font-bold text-green-600">
                  {filteredReports.filter(r => parseFloat(r.attendancePercentage) >= 75).length}
                </p>
              </div>
              <div className="bg-white rounded-lg shadow p-4 text-center">
                <p className="text-gray-600 text-sm mb-1">50% - 75%</p>
                <p className="text-2xl font-bold text-yellow-600">
                  {filteredReports.filter(r => parseFloat(r.attendancePercentage) >= 50 && parseFloat(r.attendancePercentage) < 75).length}
                </p>
              </div>
              <div className="bg-white rounded-lg shadow p-4 text-center">
                <p className="text-gray-600 text-sm mb-1">Below 50%</p>
                <p className="text-2xl font-bold text-red-600">
                  {filteredReports.filter(r => parseFloat(r.attendancePercentage) < 50).length}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </ProtectedRoute>
  )
}