# 🎨 Art Gallery Admin - Management System

A beautiful and intuitive admin panel for managing art gallery collections with smooth animations, micro-interactions, and modern UI effects.

## ✨ Features

### 🎯 Core Functionality
- **Dashboard** - Overview with animated summary cards and activity feed
- **Artists Management** - Create, edit, delete, and preview artist profiles
- **Artworks Management** - Manage artwork collection with status tracking
- **Media Management** - Upload and organize artwork media files

### 🎭 Visual Effects & Animations
- **Smooth Transitions** - Every action has fluid animations
- **Card-based UI** - Interactive cards with hover effects and lift animations
- **Micro-interactions** - Button presses, form focus states, and loading states
- **Staggered Animations** - Cards appear with elegant timing delays
- **Success/Error Feedback** - Visual feedback with color-coded animations
- **Responsive Design** - Beautiful on all screen sizes

### 🔧 Technical Features
- **Next.js 15** with App Router
- **Framer Motion** for smooth animations
- **Tailwind CSS** for styling
- **Supabase** for database operations
- **TypeScript** for type safety
- **Real-time Updates** - Live data synchronization

## 🚀 Getting Started

### Prerequisites
- Node.js 18+ 
- npm, yarn, pnpm, or bun
- Supabase account and project

### Installation

1. **Clone and navigate to the project:**
```bash
cd art-gallery-admin
```

2. **Install dependencies:**
```bash
npm install
# or
yarn install
# or
pnpm install
# or
bun install
```

3. **Set up environment variables:**
Create a `.env.local` file in the root directory:
```env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
```

4. **Run the development server:**
```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

5. **Open your browser:**
Navigate to [http://localhost:3000](http://localhost:3000) to see the admin panel.

## 🎨 UI Components & Effects

### Dashboard
- **Animated Summary Cards** - Fade in with upward motion
- **Hover Effects** - Cards scale up with shadow glow
- **Activity Timeline** - Slides in from right with staggered timing
- **Success Highlights** - Green glow animation on data updates

### Artists Management
- **Card-based Layout** - Staggered fade+scale animations
- **Form Transitions** - Smooth slide-down effects
- **Inline Editing** - Fields morph into inputs with transforms
- **Success Feedback** - Green flash on successful saves
- **Error Handling** - Shake animation for validation errors

### Artworks Management
- **Status Animations** - Color transitions for status changes
- **Image Previews** - Hover zoom effects on thumbnails
- **Modal Expansions** - Fade+scale animations for previews
- **Dynamic Updates** - Cards fly into grid after creation

### Media Management
- **File Upload** - Progress bar with gradient animation
- **Thumbnail Previews** - Pop-in effects on upload
- **Drag & Drop** - Smooth rearrangement animations
- **Type Indicators** - Animated badges for media types

## 🛠️ Development

### Project Structure
```
art-gallery-admin/
├── src/
│   ├── app/
│   │   ├── globals.css      # Global styles with animations
│   │   ├── layout.tsx       # Root layout
│   │   └── page.tsx         # Main page with navigation
│   ├── components/
│   │   ├── Dashboard.tsx    # Dashboard with stats
│   │   ├── ArtistsManagement.tsx
│   │   ├── ArtworksManagement.tsx
│   │   ├── MediaManagement.tsx
│   │   └── Navigation.tsx   # Sidebar navigation
│   └── lib/
│       ├── supabase.ts      # Database client
│       └── utils.ts         # Utility functions
├── tailwind.config.js       # Animation configurations
└── package.json
```

### Key Dependencies
- `framer-motion` - Animation library
- `@supabase/supabase-js` - Database client
- `lucide-react` - Icon library
- `clsx` & `tailwind-merge` - Utility functions

## 🎯 Usage

1. **Dashboard** - View overview statistics and recent activity
2. **Artists** - Manage artist profiles with bio, nationality, and contact info
3. **Artworks** - Create and manage artwork entries with pricing and status
4. **Media** - Upload and organize images/videos for artworks

## 🎨 Customization

### Adding New Animations
The project uses Tailwind CSS with custom animations defined in `tailwind.config.js`. You can add new effects by:

1. Adding keyframes to the `keyframes` section
2. Creating animation classes in the `animation` section
3. Using the animations in your components

### Styling
All styles are in `src/app/globals.css` with utility classes for common patterns like cards, buttons, and form elements.

## 🚀 Deployment

The app is ready for deployment on Vercel, Netlify, or any other Next.js-compatible platform.

```bash
npm run build
npm start
```

## 📱 Responsive Design

The admin panel is fully responsive with:
- Mobile-first design approach
- Collapsible navigation on mobile
- Adaptive grid layouts
- Touch-friendly interactions

## 🎭 Animation Philosophy

Every interaction in the admin panel is designed to:
- **Guide the user** - Visual cues show what's interactive
- **Provide feedback** - Clear success/error states
- **Feel responsive** - Immediate visual response to actions
- **Maintain context** - Smooth transitions preserve spatial relationships

The result is an admin interface that feels modern, intuitive, and delightful to use! ✨