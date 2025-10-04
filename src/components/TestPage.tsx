'use client'

import { motion } from 'framer-motion'

export default function TestPage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-6">
      <motion.div
        className="max-w-4xl mx-auto"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
      >
        <motion.h1
          className="text-4xl font-bold text-gray-900 mb-8 text-center"
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.2, duration: 0.5 }}
        >
          🎨 Art Gallery Admin
        </motion.h1>
        
        <motion.div
          className="grid grid-cols-1 md:grid-cols-3 gap-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.4, duration: 0.6 }}
        >
          <motion.div
            className="card p-6 text-center"
            whileHover={{ scale: 1.05 }}
            transition={{ type: "spring", stiffness: 300 }}
          >
            <h2 className="text-2xl font-semibold text-blue-600 mb-2">Dashboard</h2>
            <p className="text-gray-600">Overview and statistics</p>
          </motion.div>
          
          <motion.div
            className="card p-6 text-center"
            whileHover={{ scale: 1.05 }}
            transition={{ type: "spring", stiffness: 300 }}
          >
            <h2 className="text-2xl font-semibold text-green-600 mb-2">Artists</h2>
            <p className="text-gray-600">Manage artist profiles</p>
          </motion.div>
          
          <motion.div
            className="card p-6 text-center"
            whileHover={{ scale: 1.05 }}
            transition={{ type: "spring", stiffness: 300 }}
          >
            <h2 className="text-2xl font-semibold text-purple-600 mb-2">Artworks</h2>
            <p className="text-gray-600">Manage artwork collection</p>
          </motion.div>
        </motion.div>
        
        <motion.div
          className="mt-8 text-center"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6, duration: 0.5 }}
        >
          <p className="text-lg text-gray-700 mb-4">
            Your admin panel is working! 🎉
          </p>
          <p className="text-sm text-gray-500">
            Use the sidebar navigation to explore different sections.
          </p>
        </motion.div>
      </motion.div>
    </div>
  )
}
