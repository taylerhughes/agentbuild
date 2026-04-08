-- Seed Tailwind UI Design System
-- This script populates the design_systems, design_tokens, and design_system_components tables

-- Insert Tailwind UI design system
INSERT INTO public.design_systems (id, name, slug, description, version, framework, npm_packages, documentation_url)
VALUES (
  '00000000-0000-0000-0000-000000000001',
  'Tailwind UI',
  'tailwind-ui',
  'Beautiful UI components, crafted by the creators of Tailwind CSS. Built with Tailwind CSS and React.',
  '3.4.0',
  'react',
  ARRAY['tailwindcss', '@headlessui/react', '@heroicons/react'],
  'https://tailwindui.com'
);

-- Insert Color Tokens
INSERT INTO public.design_tokens (design_system_id, category, name, value, css_variable, metadata) VALUES
('00000000-0000-0000-0000-000000000001', 'colors', 'slate-50', '#f8fafc', '--color-slate-50', '{"hex": "#f8fafc", "usage": "Backgrounds"}'),
('00000000-0000-0000-0000-000000000001', 'colors', 'slate-100', '#f1f5f9', '--color-slate-100', '{"hex": "#f1f5f9", "usage": "Backgrounds"}'),
('00000000-0000-0000-0000-000000000001', 'colors', 'slate-200', '#e2e8f0', '--color-slate-200', '{"hex": "#e2e8f0", "usage": "Borders"}'),
('00000000-0000-0000-0000-000000000001', 'colors', 'slate-300', '#cbd5e1', '--color-slate-300', '{"hex": "#cbd5e1", "usage": "Borders"}'),
('00000000-0000-0000-0000-000000000001', 'colors', 'slate-400', '#94a3b8', '--color-slate-400', '{"hex": "#94a3b8", "usage": "Placeholders"}'),
('00000000-0000-0000-0000-000000000001', 'colors', 'slate-500', '#64748b', '--color-slate-500', '{"hex": "#64748b", "usage": "Secondary text"}'),
('00000000-0000-0000-0000-000000000001', 'colors', 'slate-600', '#475569', '--color-slate-600', '{"hex": "#475569", "usage": "Secondary text"}'),
('00000000-0000-0000-0000-000000000001', 'colors', 'slate-700', '#334155', '--color-slate-700', '{"hex": "#334155", "usage": "Body text"}'),
('00000000-0000-0000-0000-000000000001', 'colors', 'slate-800', '#1e293b', '--color-slate-800', '{"hex": "#1e293b", "usage": "Headings"}'),
('00000000-0000-0000-0000-000000000001', 'colors', 'slate-900', '#0f172a', '--color-slate-900', '{"hex": "#0f172a", "usage": "Headings"}'),
('00000000-0000-0000-0000-000000000001', 'colors', 'blue-50', '#eff6ff', '--color-blue-50', '{"hex": "#eff6ff", "usage": "Primary light backgrounds"}'),
('00000000-0000-0000-0000-000000000001', 'colors', 'blue-100', '#dbeafe', '--color-blue-100', '{"hex": "#dbeafe", "usage": "Primary light backgrounds"}'),
('00000000-0000-0000-0000-000000000001', 'colors', 'blue-200', '#bfdbfe', '--color-blue-200', '{"hex": "#bfdbfe", "usage": "Primary borders"}'),
('00000000-0000-0000-0000-000000000001', 'colors', 'blue-300', '#93c5fd', '--color-blue-300', '{"hex": "#93c5fd", "usage": "Primary borders"}'),
('00000000-0000-0000-0000-000000000001', 'colors', 'blue-400', '#60a5fa', '--color-blue-400', '{"hex": "#60a5fa", "usage": "Primary hover"}'),
('00000000-0000-0000-0000-000000000001', 'colors', 'blue-500', '#3b82f6', '--color-blue-500', '{"hex": "#3b82f6", "usage": "Primary"}'),
('00000000-0000-0000-0000-000000000001', 'colors', 'blue-600', '#2563eb', '--color-blue-600', '{"hex": "#2563eb", "usage": "Primary default"}'),
('00000000-0000-0000-0000-000000000001', 'colors', 'blue-700', '#1d4ed8', '--color-blue-700', '{"hex": "#1d4ed8", "usage": "Primary active"}'),
('00000000-0000-0000-0000-000000000001', 'colors', 'blue-800', '#1e40af', '--color-blue-800', '{"hex": "#1e40af", "usage": "Primary dark"}'),
('00000000-0000-0000-0000-000000000001', 'colors', 'blue-900', '#1e3a8a', '--color-blue-900', '{"hex": "#1e3a8a", "usage": "Primary dark"}'),
('00000000-0000-0000-0000-000000000001', 'colors', 'red-50', '#fef2f2', '--color-red-50', '{"hex": "#fef2f2", "usage": "Error backgrounds"}'),
('00000000-0000-0000-0000-000000000001', 'colors', 'red-600', '#dc2626', '--color-red-600', '{"hex": "#dc2626", "usage": "Error default"}'),
('00000000-0000-0000-0000-000000000001', 'colors', 'red-700', '#b91c1c', '--color-red-700', '{"hex": "#b91c1c", "usage": "Error hover"}'),
('00000000-0000-0000-0000-000000000001', 'colors', 'green-50', '#f0fdf4', '--color-green-50', '{"hex": "#f0fdf4", "usage": "Success backgrounds"}'),
('00000000-0000-0000-0000-000000000001', 'colors', 'green-600', '#16a34a', '--color-green-600', '{"hex": "#16a34a", "usage": "Success default"}'),
('00000000-0000-0000-0000-000000000001', 'colors', 'green-700', '#15803d', '--color-green-700', '{"hex": "#15803d", "usage": "Success hover"}'),
('00000000-0000-0000-0000-000000000001', 'colors', 'yellow-50', '#fefce8', '--color-yellow-50', '{"hex": "#fefce8", "usage": "Warning backgrounds"}'),
('00000000-0000-0000-0000-000000000001', 'colors', 'yellow-600', '#ca8a04', '--color-yellow-600', '{"hex": "#ca8a04", "usage": "Warning default"}');

-- Insert Typography Tokens
INSERT INTO public.design_tokens (design_system_id, category, name, value, css_variable, metadata) VALUES
('00000000-0000-0000-0000-000000000001', 'typography', 'font-sans', 'ui-sans-serif, system-ui, sans-serif', '--font-sans', '{"usage": "Body text"}'),
('00000000-0000-0000-0000-000000000001', 'typography', 'font-mono', 'ui-monospace, monospace', '--font-mono', '{"usage": "Code"}'),
('00000000-0000-0000-0000-000000000001', 'typography', 'text-xs', '0.75rem', '--text-xs', '{"px": "12px", "lineHeight": "1rem"}'),
('00000000-0000-0000-0000-000000000001', 'typography', 'text-sm', '0.875rem', '--text-sm', '{"px": "14px", "lineHeight": "1.25rem"}'),
('00000000-0000-0000-0000-000000000001', 'typography', 'text-base', '1rem', '--text-base', '{"px": "16px", "lineHeight": "1.5rem"}'),
('00000000-0000-0000-0000-000000000001', 'typography', 'text-lg', '1.125rem', '--text-lg', '{"px": "18px", "lineHeight": "1.75rem"}'),
('00000000-0000-0000-0000-000000000001', 'typography', 'text-xl', '1.25rem', '--text-xl', '{"px": "20px", "lineHeight": "1.75rem"}'),
('00000000-0000-0000-0000-000000000001', 'typography', 'text-2xl', '1.5rem', '--text-2xl', '{"px": "24px", "lineHeight": "2rem"}'),
('00000000-0000-0000-0000-000000000001', 'typography', 'text-3xl', '1.875rem', '--text-3xl', '{"px": "30px", "lineHeight": "2.25rem"}'),
('00000000-0000-0000-0000-000000000001', 'typography', 'font-normal', '400', '--font-normal', '{"usage": "Body text"}'),
('00000000-0000-0000-0000-000000000001', 'typography', 'font-medium', '500', '--font-medium', '{"usage": "Emphasis"}'),
('00000000-0000-0000-0000-000000000001', 'typography', 'font-semibold', '600', '--font-semibold', '{"usage": "Subheadings"}'),
('00000000-0000-0000-0000-000000000001', 'typography', 'font-bold', '700', '--font-bold', '{"usage": "Headings"}');

-- Insert Spacing Tokens
INSERT INTO public.design_tokens (design_system_id, category, name, value, css_variable, metadata) VALUES
('00000000-0000-0000-0000-000000000001', 'spacing', 'space-1', '0.25rem', '--space-1', '{"px": "4px"}'),
('00000000-0000-0000-0000-000000000001', 'spacing', 'space-2', '0.5rem', '--space-2', '{"px": "8px"}'),
('00000000-0000-0000-0000-000000000001', 'spacing', 'space-3', '0.75rem', '--space-3', '{"px": "12px"}'),
('00000000-0000-0000-0000-000000000001', 'spacing', 'space-4', '1rem', '--space-4', '{"px": "16px"}'),
('00000000-0000-0000-0000-000000000001', 'spacing', 'space-6', '1.5rem', '--space-6', '{"px": "24px"}'),
('00000000-0000-0000-0000-000000000001', 'spacing', 'space-8', '2rem', '--space-8', '{"px": "32px"}'),
('00000000-0000-0000-0000-000000000001', 'spacing', 'space-12', '3rem', '--space-12', '{"px": "48px"}'),
('00000000-0000-0000-0000-000000000001', 'spacing', 'space-16', '4rem', '--space-16', '{"px": "64px"}');

-- Insert Component: Button
INSERT INTO public.design_system_components (design_system_id, component_name, category, code_template, props_schema, usage_example, dependencies)
VALUES (
  '00000000-0000-0000-0000-000000000001',
  'Button',
  'forms',
  'interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ''primary'' | ''secondary'' | ''danger''
  size?: ''sm'' | ''md'' | ''lg''
  fullWidth?: boolean
}

export function Button({
  variant = ''primary'',
  size = ''md'',
  fullWidth = false,
  className = '''',
  children,
  ...props
}: ButtonProps) {
  const baseClasses = ''inline-flex items-center justify-center font-medium rounded-md focus:outline-none focus:ring-2 focus:ring-offset-2 transition-colors''

  const variantClasses = {
    primary: ''bg-blue-600 text-white hover:bg-blue-700 focus:ring-blue-500'',
    secondary: ''bg-slate-200 text-slate-900 hover:bg-slate-300 focus:ring-slate-500'',
    danger: ''bg-red-600 text-white hover:bg-red-700 focus:ring-red-500''
  }

  const sizeClasses = {
    sm: ''px-3 py-1.5 text-sm'',
    md: ''px-4 py-2 text-base'',
    lg: ''px-6 py-3 text-lg''
  }

  const widthClass = fullWidth ? ''w-full'' : ''''

  return (
    <button
      className={`${baseClasses} ${variantClasses[variant]} ${sizeClasses[size]} ${widthClass} ${className}`}
      {...props}
    >
      {children}
    </button>
  )
}',
  '{"variant": {"type": "string", "enum": ["primary", "secondary", "danger"], "default": "primary"}, "size": {"type": "string", "enum": ["sm", "md", "lg"], "default": "md"}, "fullWidth": {"type": "boolean", "default": false}}',
  '<Button variant="primary" size="md">Click me</Button>
<Button variant="secondary">Cancel</Button>
<Button variant="danger" size="sm">Delete</Button>',
  ARRAY['react']
);

-- Insert Component: Input
INSERT INTO public.design_system_components (design_system_id, component_name, category, code_template, props_schema, usage_example, dependencies)
VALUES (
  '00000000-0000-0000-0000-000000000001',
  'Input',
  'forms',
  'interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string
  error?: string
  helperText?: string
}

export function Input({
  label,
  error,
  helperText,
  className = '''',
  ...props
}: InputProps) {
  const id = props.id || props.name

  return (
    <div className="w-full">
      {label && (
        <label htmlFor={id} className="block text-sm font-medium text-slate-700 mb-1">
          {label}
        </label>
      )}
      <input
        id={id}
        className={`block w-full rounded-md border-slate-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm ${error ? ''border-red-500'' : ''''} ${className}`}
        {...props}
      />
      {error && (
        <p className="mt-1 text-sm text-red-600">{error}</p>
      )}
      {helperText && !error && (
        <p className="mt-1 text-sm text-slate-500">{helperText}</p>
      )}
    </div>
  )
}',
  '{"label": {"type": "string"}, "error": {"type": "string"}, "helperText": {"type": "string"}}',
  '<Input label="Email" type="email" placeholder="you@example.com" />
<Input label="Password" type="password" error="Password is required" />',
  ARRAY['react']
);

-- Insert Component: Card
INSERT INTO public.design_system_components (design_system_id, component_name, category, code_template, props_schema, usage_example, dependencies)
VALUES (
  '00000000-0000-0000-0000-000000000001',
  'Card',
  'layout',
  'interface CardProps {
  children: React.ReactNode
  className?: string
  padding?: ''sm'' | ''md'' | ''lg''
}

export function Card({ children, className = '''', padding = ''md'' }: CardProps) {
  const paddingClasses = {
    sm: ''p-4'',
    md: ''p-6'',
    lg: ''p-8''
  }

  return (
    <div className={`bg-white rounded-lg shadow ${paddingClasses[padding]} ${className}`}>
      {children}
    </div>
  )
}',
  '{"padding": {"type": "string", "enum": ["sm", "md", "lg"], "default": "md"}}',
  '<Card>
  <h3 className="text-lg font-semibold mb-2">Card Title</h3>
  <p className="text-slate-600">Card content goes here</p>
</Card>',
  ARRAY['react']
);

-- Insert Component: Badge
INSERT INTO public.design_system_components (design_system_id, component_name, category, code_template, props_schema, usage_example, dependencies)
VALUES (
  '00000000-0000-0000-0000-000000000001',
  'Badge',
  'data-display',
  'interface BadgeProps {
  children: React.ReactNode
  variant?: ''default'' | ''success'' | ''warning'' | ''danger''
  size?: ''sm'' | ''md''
}

export function Badge({ children, variant = ''default'', size = ''md'' }: BadgeProps) {
  const variantClasses = {
    default: ''bg-slate-100 text-slate-800'',
    success: ''bg-green-100 text-green-800'',
    warning: ''bg-yellow-100 text-yellow-800'',
    danger: ''bg-red-100 text-red-800''
  }

  const sizeClasses = {
    sm: ''px-2 py-0.5 text-xs'',
    md: ''px-2.5 py-1 text-sm''
  }

  return (
    <span className={`inline-flex items-center rounded-full font-medium ${variantClasses[variant]} ${sizeClasses[size]}`}>
      {children}
    </span>
  )
}',
  '{"variant": {"type": "string", "enum": ["default", "success", "warning", "danger"], "default": "default"}, "size": {"type": "string", "enum": ["sm", "md"], "default": "md"}}',
  '<Badge variant="success">Active</Badge>
<Badge variant="warning">Pending</Badge>
<Badge variant="danger" size="sm">Error</Badge>',
  ARRAY['react']
);

-- Insert Component: Alert
INSERT INTO public.design_system_components (design_system_id, component_name, category, code_template, props_schema, usage_example, dependencies)
VALUES (
  '00000000-0000-0000-0000-000000000001',
  'Alert',
  'feedback',
  'interface AlertProps {
  children: React.ReactNode
  variant?: ''info'' | ''success'' | ''warning'' | ''danger''
  title?: string
  onClose?: () => void
}

export function Alert({ children, variant = ''info'', title, onClose }: AlertProps) {
  const variantClasses = {
    info: ''bg-blue-50 border-blue-200 text-blue-800'',
    success: ''bg-green-50 border-green-200 text-green-800'',
    warning: ''bg-yellow-50 border-yellow-200 text-yellow-800'',
    danger: ''bg-red-50 border-red-200 text-red-800''
  }

  return (
    <div className={`rounded-md border p-4 ${variantClasses[variant]}`}>
      <div className="flex">
        <div className="flex-1">
          {title && <h3 className="font-medium mb-1">{title}</h3>}
          <div className="text-sm">{children}</div>
        </div>
        {onClose && (
          <button onClick={onClose} className="ml-3 flex-shrink-0">
            <span className="sr-only">Close</span>
            <svg className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
            </svg>
          </button>
        )}
      </div>
    </div>
  )
}',
  '{"variant": {"type": "string", "enum": ["info", "success", "warning", "danger"], "default": "info"}, "title": {"type": "string"}}',
  '<Alert variant="success" title="Success!">
  Your changes have been saved.
</Alert>
<Alert variant="danger">
  There was an error processing your request.
</Alert>',
  ARRAY['react']
);
