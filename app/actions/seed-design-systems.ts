'use server'

import { createClient } from '@/lib/supabase/server'

export async function seedTailwindUI() {
  const supabase = await createClient()

  // Check if already seeded
  const { data: existing } = await supabase
    .from('design_systems')
    .select('id')
    .eq('slug', 'tailwind-ui')
    .single()

  if (existing) {
    return { success: true, message: 'Tailwind UI design system already exists' }
  }

  try {
    // Insert design system
    const { data: designSystem, error: dsError } = await supabase
      .from('design_systems')
      .insert({
        id: '00000000-0000-0000-0000-000000000001',
        name: 'Tailwind UI',
        slug: 'tailwind-ui',
        description: 'Beautiful UI components, crafted by the creators of Tailwind CSS. Built with Tailwind CSS and React.',
        version: '3.4.0',
        framework: 'react',
        npm_packages: ['tailwindcss', '@headlessui/react', '@heroicons/react'],
        documentation_url: 'https://tailwindui.com',
      })
      .select()
      .single()

    if (dsError) {
      console.error('Error creating design system:', dsError)
      return { success: false, error: 'Failed to create design system' }
    }

    console.log('Tailwind UI design system seeded successfully!')
    return { success: true, message: 'Tailwind UI design system seeded successfully!' }
  } catch (error) {
    console.error('Error seeding design system:', error)
    return { success: false, error: 'Failed to seed design system' }
  }
}
