/**
 * HTML Parser Utility
 * Parses HTML strings into tree structures for element-level editing
 */

export interface ElementNode {
  id: string // Unique identifier
  type: 'element' | 'text'
  tagName?: string // For element nodes
  textContent?: string // For text nodes
  classes: string[]
  attributes: Record<string, string>
  children: ElementNode[]
  depth: number
  path: string // Human-readable path (e.g., "div.container > button.primary")
  selector: string // CSS selector
}

/**
 * Generate a unique ID for an element
 */
function generateElementId(): string {
  return `elem_${Math.random().toString(36).substr(2, 9)}`
}

/**
 * Parse HTML string into element tree structure
 */
export function parseHtmlToTree(html: string): ElementNode[] {
  if (typeof window === 'undefined') {
    // Server-side: return empty array
    return []
  }

  const parser = new DOMParser()
  const doc = parser.parseFromString(html, 'text/html')

  // Start parsing from body's children
  const rootNodes: ElementNode[] = []

  function parseNode(node: Node, depth: number = 0, parentPath: string = ''): ElementNode | null {
    if (node.nodeType === Node.ELEMENT_NODE) {
      const element = node as Element
      const id = generateElementId()
      const tagName = element.tagName.toLowerCase()
      const classList = Array.from(element.classList)
      const classString = classList.length > 0 ? `.${classList.join('.')}` : ''
      const path = parentPath ? `${parentPath} > ${tagName}${classString}` : `${tagName}${classString}`

      // Build CSS selector
      const selector = `[data-element-id="${id}"]`

      // Parse attributes
      const attributes: Record<string, string> = {}
      Array.from(element.attributes).forEach(attr => {
        attributes[attr.name] = attr.value
      })

      // Parse children
      const children: ElementNode[] = []
      node.childNodes.forEach(child => {
        const parsedChild = parseNode(child, depth + 1, path)
        if (parsedChild) {
          children.push(parsedChild)
        }
      })

      return {
        id,
        type: 'element',
        tagName,
        classes: classList,
        attributes,
        children,
        depth,
        path,
        selector,
      }
    } else if (node.nodeType === Node.TEXT_NODE) {
      const text = node.textContent?.trim() || ''
      if (text.length === 0) {
        return null // Skip empty text nodes
      }

      const id = generateElementId()
      const truncatedText = text.length > 30 ? `${text.substring(0, 30)}...` : text
      const path = parentPath ? `${parentPath} > "${truncatedText}"` : `"${truncatedText}"`

      return {
        id,
        type: 'text',
        textContent: text,
        classes: [],
        attributes: {},
        children: [],
        depth,
        path,
        selector: `[data-element-id="${id}"]`,
      }
    }

    return null
  }

  doc.body.childNodes.forEach(node => {
    const parsed = parseNode(node)
    if (parsed) {
      rootNodes.push(parsed)
    }
  })

  return rootNodes
}

/**
 * Inject element IDs into HTML string
 * Adds data-element-id attributes to each element for selection
 */
export function injectElementIds(html: string, tree: ElementNode[]): string {
  if (typeof window === 'undefined') {
    return html
  }

  const parser = new DOMParser()
  const doc = parser.parseFromString(html, 'text/html')

  // Map to store element IDs by position
  const idMap = new Map<Node, string>()

  // Build ID map from tree
  function buildIdMap(nodes: ElementNode[], domNodes: NodeList, startIndex: number = 0) {
    let nodeIndex = startIndex

    nodes.forEach(treeNode => {
      const domNode = Array.from(domNodes)[nodeIndex]
      if (domNode) {
        idMap.set(domNode, treeNode.id)

        if (treeNode.children.length > 0 && domNode.childNodes.length > 0) {
          buildIdMap(treeNode.children, domNode.childNodes)
        }

        nodeIndex++
      }
    })
  }

  buildIdMap(tree, doc.body.childNodes)

  // Inject IDs into DOM
  function injectIds(node: Node) {
    const id = idMap.get(node)

    if (node.nodeType === Node.ELEMENT_NODE) {
      const element = node as Element
      if (id) {
        element.setAttribute('data-element-id', id)
      }
    } else if (node.nodeType === Node.TEXT_NODE && id) {
      // Wrap text nodes in span with data-element-id
      const span = doc.createElement('span')
      span.setAttribute('data-element-id', id)
      span.setAttribute('data-text-node', 'true')
      span.textContent = node.textContent
      node.parentNode?.replaceChild(span, node)
      return // Don't recurse into replaced node
    }

    // Recurse into children
    node.childNodes.forEach(child => injectIds(child))
  }

  doc.body.childNodes.forEach(node => injectIds(node))

  return doc.body.innerHTML
}

/**
 * Find element node by ID in tree
 */
export function findElementById(tree: ElementNode[], id: string): ElementNode | null {
  for (const node of tree) {
    if (node.id === id) {
      return node
    }

    const found = findElementById(node.children, id)
    if (found) {
      return found
    }
  }

  return null
}

/**
 * Get parent path for breadcrumb
 */
export function getElementBreadcrumb(tree: ElementNode[], elementId: string): ElementNode[] {
  const breadcrumb: ElementNode[] = []

  function traverse(nodes: ElementNode[], parents: ElementNode[] = []): boolean {
    for (const node of nodes) {
      if (node.id === elementId) {
        breadcrumb.push(...parents, node)
        return true
      }

      if (traverse(node.children, [...parents, node])) {
        return true
      }
    }
    return false
  }

  traverse(tree)
  return breadcrumb
}

/**
 * Flatten tree into array for easier iteration
 */
export function flattenTree(tree: ElementNode[]): ElementNode[] {
  const flat: ElementNode[] = []

  function traverse(nodes: ElementNode[]) {
    nodes.forEach(node => {
      flat.push(node)
      traverse(node.children)
    })
  }

  traverse(tree)
  return flat
}
