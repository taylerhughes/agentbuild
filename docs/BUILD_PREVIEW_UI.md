# Build Preview UI - Implementation Summary

## Overview
Added a Replit-style iframe preview to the Forge project dashboard, allowing users to view and interact with deployed applications directly in the UI.

## What Was Implemented

### 1. **Project Preview Component** (`components/project-preview.tsx`)
A full-featured iframe viewer with:
- **iframe display** showing the deployed application
- **URL bar** displaying the current preview URL
- **Loading states** with spinner while iframe loads
- **Error handling** with retry button
- **Control buttons**: Refresh preview, Open in new tab
- **Branch indicator** showing which branch is being previewed
- **Sandbox attributes** for security

### 2. **Branch Selector** (`components/branch-selector.tsx`)
Dropdown component to switch between deployments:
- **Main deployment** (production) displayed at top
- **Branch previews** listed below with ticket titles
- **Status indicators**: 🔨 Building, ● Running, ❌ Failed, ○ Stopped
- **Checkmark** showing currently selected branch
- **Click outside to close** functionality
- **Keyboard accessible**

### 3. **Deployment List** (`components/deployment-list.tsx`)
Sidebar showing all active deployments:
- **Production deployment** section
- **Branch previews** section with count
- **Status badges** with colored indicators
- **Preview buttons** to switch iframe to that deployment
- **Empty state** when no deployments exist
- **Truncated URLs** for better display

### 4. **Build Status Card** (`components/build-status-card.tsx`)
Shows build progress and history:
- **Active builds** section with in-progress builds
- **Recent builds** section showing last 3 completed
- **Status badges**: Building, Success, Failed, Stopped
- **Build duration** and **start time** display
- **Animated spinner** for in-progress builds
- **Ticket title** and **branch name** for each build

### 5. **Server Actions** (`app/actions/builds.ts`)
Backend functions to fetch deployment data:
- **`getProjectDeployments(projectSlug)`** - Fetches all deployments and builds
  - Queries `projects` table for main deployment
  - Queries `branch_deployments` table for branch previews
  - Queries `tickets` table for builds
  - Returns deployments array and builds array

- **`getBuildStatus(buildId)`** - Fetches CodeBuild status via AWS SDK
  - Returns status, start time, end time, duration
  - Handles errors gracefully

- **`getTaskStatus(taskArn)`** - Fetches ECS task status via AWS SDK
  - Returns task status and health

- **`refreshDeploymentStatus(projectSlug)`** - Force refresh all deployment data

### 6. **Project Dashboard Client** (`components/project-dashboard-client.tsx`)
Main dashboard component orchestrating all pieces:
- **3-column responsive layout** (2 cols preview, 1 col sidebar)
- **Branch selector** with refresh button
- **Preview iframe** (600px height, resizable)
- **Auto-polling** every 10 seconds when builds are active
- **State management** for current branch selection
- **Empty state** when project not provisioned

### 7. **Updated Project Page** (`app/projects/[slug]/page.tsx`)
Modified to include the new dashboard:
- **Fetches deployments and builds** on server side
- **Passes data** to client component as props
- **Placed above** project links grid
- **Maintains existing** PRD, Backlog, UI Concepts links

### 8. **Ticket Card Enhancements** (`components/project-backlog.tsx`)
Added deployment indicators to tickets:
- **"🚀 Deployed" badge** on tickets with `preview_url`
- **Shows alongside** agent status badges
- **In ticket detail modal**: New "Preview Deployment" section with "View Live Preview" button
- **Direct link** to preview URL in modal

## UI Layout

```
┌────────────────────────────────────────────────────────────────┐
│ Project: My App                                    [← Back]     │
├────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ┌──────────────────────────────────┬──────────────────────┐  │
│  │                                  │ Active Builds (1)    │  │
│  │  [main ▼] [Refresh]              │  🔨 Add footer - 3m  │  │
│  │  ┌────────────────────────────┐  │                      │  │
│  │  │   URL: my-app.apt.build    │  │ Branch Previews (2)  │  │
│  │  ├────────────────────────────┤  │  ● main - Running    │  │
│  │  │                            │  │  🚀 ticket-123       │  │
│  │  │    iframe preview          │  │  🔨 ticket-456       │  │
│  │  │                            │  │                      │  │
│  │  │    (600px height)          │  │ Recent Builds        │  │
│  │  │                            │  │  ✅ Footer - 5m 2s   │  │
│  │  └────────────────────────────┘  │  ❌ Header - Failed  │  │
│  │                                  │                      │  │
│  └──────────────────────────────────┴──────────────────────┘  │
│                                                                 │
│  [PRD Card]  [Backlog Card]  [UI Concepts Card]                │
│                                                                 │
└────────────────────────────────────────────────────────────────┘
```

## Data Flow

### Initial Load
```
1. Project page loads (server component)
    ↓
2. Calls getProjectDeployments(projectSlug)
    ↓
3. Queries database for:
   - Project main deployment (preview_url)
   - Branch deployments from branch_deployments table
   - Recent tickets with build_id
    ↓
4. For each build, calls getBuildStatus() from AWS
    ↓
5. Returns {deployments[], builds[]}
    ↓
6. Passes to ProjectDashboardClient as props
    ↓
7. Client renders preview iframe + sidebar
```

### Real-time Updates
```
1. Component mounts with initial data
    ↓
2. useEffect detects active builds (status: IN_PROGRESS)
    ↓
3. Sets up 10-second polling interval
    ↓
4. Every 10s: Call refreshDeploymentStatus()
    ↓
5. Update deployments and builds state
    ↓
6. Re-render UI with latest data
    ↓
7. Stop polling when no active builds
```

### User Interactions
```
User clicks branch in dropdown
    ↓
onSelectBranch(deployment) called
    ↓
Update currentBranch state
    ↓
iframe src updates to new preview URL
    ↓
Loading state shows until iframe loads
```

## Technical Details

### iframe Configuration
```tsx
<iframe
  src={previewUrl}
  sandbox="allow-same-origin allow-scripts allow-forms allow-popups allow-top-navigation"
  className="w-full h-full border-0"
  title={`Preview: ${branchName}`}
/>
```

**Sandbox permissions:**
- `allow-same-origin` - Allows iframe to read its own localStorage/cookies
- `allow-scripts` - Allows JavaScript execution
- `allow-forms` - Allows form submission
- `allow-popups` - Allows window.open()
- `allow-top-navigation` - Allows navigation of top-level window

### Polling Strategy
- **Interval**: 10 seconds
- **Condition**: Only when `builds.some(b => b.status === 'IN_PROGRESS')`
- **Stops**: When no active builds detected
- **Error handling**: Logs error but doesn't crash
- **Performance**: Only fetches when necessary

### State Management
- **currentBranch**: String - slug of selected branch
- **deployments**: Array - all available deployments
- **builds**: Array - recent and active builds
- **isRefreshing**: Boolean - refresh button loading state

All managed with React useState, no external state library needed.

## Files Created/Modified

### New Files
1. `components/project-preview.tsx` - iframe preview component
2. `components/branch-selector.tsx` - branch dropdown
3. `components/deployment-list.tsx` - deployments sidebar
4. `components/build-status-card.tsx` - build progress display
5. `components/project-dashboard-client.tsx` - main dashboard orchestrator
6. `app/actions/builds.ts` - server actions for data fetching
7. `docs/BUILD_PREVIEW_UI.md` - this document

### Modified Files
1. `app/projects/[slug]/page.tsx` - added dashboard to project page
2. `components/project-backlog.tsx` - added deployment badges to tickets

## Benefits

✅ **Instant preview** - See deployed apps without leaving Forge
✅ **Replit-like UX** - Familiar developer experience
✅ **Branch comparison** - Easily switch between main and feature branches
✅ **No context switching** - Test features inline
✅ **Real-time updates** - Build status updates automatically
✅ **Quick testing** - Click ticket to preview that feature
✅ **Professional UI** - Clean, responsive design

## Usage

### For Users

1. **Navigate** to a project dashboard
2. **See** the preview iframe showing the main deployment
3. **Click** the branch dropdown to switch to a branch preview
4. **Click** tickets with "🚀 Deployed" badge to switch preview
5. **Use** refresh button to reload the iframe
6. **Click** "Open in new tab" to view full-screen

### For Developers

The dashboard automatically shows:
- **Main deployment** when project is provisioned
- **Branch previews** when agent creates deployments
- **Build progress** while CodeBuild is running
- **Empty state** if project not provisioned yet

No manual configuration needed!

## Known Limitations

1. **Preview height is fixed** at 600px
   - Future: Make resizable or full-screen mode

2. **No mobile preview toggle**
   - Future: Add viewport size controls (mobile/tablet/desktop)

3. **No build logs viewer**
   - Future: Add CodeBuild logs display inline

4. **No deployment health metrics**
   - Future: Show ECS task health, uptime, metrics

5. **Polling stops when leaving page**
   - Future: Use Supabase Realtime for instant updates

## Future Enhancements

- **Resizable preview** - Drag to adjust iframe height
- **Viewport controls** - Toggle between mobile/tablet/desktop widths
- **Build logs** - View CodeBuild logs inline
- **Console output** - Show browser console from iframe
- **Network inspector** - Monitor API calls from preview
- **Multiple previews** - Side-by-side comparison
- **Screenshot capture** - Take screenshots of previews
- **Recording** - Record interactions for bug reports

## Testing

To test the complete preview flow:

1. **Start dev server**: `npm run dev`
2. **Navigate** to a project: `/projects/your-project`
3. **If no preview**: Project needs to be provisioned first
4. **Create a ticket** and start the agent
5. **Wait ~10-15 minutes** for build to complete
6. **See** the preview URL in the dashboard
7. **Interact** with the deployed app in the iframe
8. **Switch branches** using the dropdown
9. **Check** the "Deployed" badge on the ticket card

## Troubleshooting

### "No Deployments Yet" shown
- Project hasn't been provisioned with AWS infrastructure
- Run `provisionProject()` via the test script first
- See `docs/TESTING_INFRASTRUCTURE.md`

### iframe shows blank/error
- Deployment may still be starting (wait 1-2 minutes)
- Check ALB target group health in AWS console
- Verify ECS task is running
- Check security groups allow port 3000

### Build status not updating
- Polling only happens when builds are in progress
- Click Refresh button to manually update
- Check browser console for errors

### Preview URL returns 502
- ECS task is still starting (give it 1-2 minutes)
- Task may have failed to start - check ECS logs
- Target group health check may be failing
