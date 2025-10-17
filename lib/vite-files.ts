export const viteFiles = [
    {
        file: "package.json",
        data: JSON.stringify(
            {
                name: "vite-react-app",
                private: true,
                version: "0.0.1",
                type: "module",
                scripts: {
                    dev: "vite",
                    build: "vite build",
                    preview: "vite preview --port 4173",
                },
                dependencies: {
                    react: "^18.3.0",
                    "react-dom": "^18.3.0",
                },
                devDependencies: {
                    "@vitejs/plugin-react": "^4.3.0",
                    vite: "^5.4.0",
                    tailwindcss: "^3.4.0",
                    postcss: "^8.4.0",
                    autoprefixer: "^10.4.0",
                },
            },
            null,
            2,
        ),
    },
    {
        file: "index.html",
        data:
            "<!doctype html>\n" +
            "<html lang=\"en\">\n" +
            "  <head>\n" +
            "    <meta charset=\"UTF-8\" />\n" +
            "    <meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\" />\n" +
            "    <title>Nerd</title>\n" +
            "  </head>\n" +
            "  <body>\n" +
            "    <div id=\"root\"></div>\n" +
            "    <script type=\"module\" src=\"/src/main.jsx\"></script>\n" +
            "  </body>\n" +
            "</html>\n",
    },
    {
        file: "src/main.jsx",
        data:
            "import React from 'react';\n" +
            "import ReactDOM from 'react-dom/client';\n" +
            "import App from './App';\n" +
            "import './index.css';\n\n" +
            "ReactDOM.createRoot(document.getElementById('root')).render(\n" +
            "  <React.StrictMode>\n" +
            "    <App />\n" +
            "  </React.StrictMode>,\n" +
            ");\n",
    },
    {
        file: "src/index.css",
        data:
            "@tailwind base;\n" +
            "@tailwind components;\n" +
            "@tailwind utilities;\n",
    },
    {
        file: "vite.config.js",
        data:
            "import { defineConfig } from 'vite';\n" +
            "import react from '@vitejs/plugin-react';\n\n" +
            "export default defineConfig({\n" +
            "  plugins: [react()],\n" +
            "  server: {\n" +
            "    historyApiFallback: true\n" +
            "  },\n" +
            "});\n",
    },
    {
        file: "tailwind.config.js",
        data:
            "/** @type {import('tailwindcss').Config} */\n" +
            "export default {\n" +
            "  content: [\n" +
            "    './index.html',\n" +
            "    './src/**/*.{js,jsx}',\n" +
            "  ],\n" +
            "  theme: {\n" +
            "    extend: {},\n" +
            "  },\n" +
            "  plugins: [],\n" +
            "}\n",
    },
    {
        file: "postcss.config.js",
        data:
            "export default {\n" +
            "  plugins: {\n" +
            "    tailwindcss: {},\n" +
            "    autoprefixer: {},\n" +
            "  },\n" +
            "}\n",
    },
    {
        file: "vercel.json",
        data: JSON.stringify({
            "rewrites": [
                {
                    "source": "/(.*)",
                    "destination": "/index.html"
                }
            ]
        }, null, 2),
    }
];

export function convertToViteFormat(files: Record<string, string>) {
    const initialFiles = Object.entries(files).map(([path, content]) => ({
        file: path,
        data: content,
    }));

    const vFiles = new Map(viteFiles.map((file) => [file.file, file.data]));

    // Find and parse package.json from input files
    let inputPackageJson = null;
    for (const file of initialFiles) {
        const fileName = file.file.slice(1);
        if (fileName.includes('package.json')) {
            try {
                inputPackageJson = JSON.parse(file.data);
            } catch (e) {
                console.error('Error parsing input package.json:', e);
            }
            break;
        }
    }

    // Merge dependencies from input package.json into vite package.json
    if (inputPackageJson && vFiles.has('package.json')) {
        try {
            const vitePackageJson = JSON.parse(vFiles.get('package.json')!);

            // Merge dependencies from input, excluding react-scripts and other non-vite packages
            if (inputPackageJson.dependencies) {
                const excludedDeps = ['react-scripts', 'web-vitals'];
                for (const [dep, version] of Object.entries(inputPackageJson.dependencies)) {
                    if (!excludedDeps.includes(dep) && !vitePackageJson.dependencies[dep]) {
                        vitePackageJson.dependencies[dep] = version as string;
                    }
                }
            }

            // Update the vFiles map with the merged package.json
            vFiles.set('package.json', JSON.stringify(vitePackageJson, null, 2));
        } catch (e) {
            console.error('Error merging package.json:', e);
        }
    }

    // Process other files
    for (const file of initialFiles) {
        const fileName = file.file.slice(1);

        if (!fileName.includes('public/index.html') &&
            !fileName.includes('index.js') &&
            !fileName.includes('styles.css') &&
            !fileName.includes('package.json')) {

            const newFileName = 'src/' + fileName.replace('.js', '.jsx');

            if (!vFiles.has(newFileName)) {
                let fileContent = file.data;

                // Calculate the directory depth of the current file
                const fileDepth = (newFileName.match(/\//g) || []).length - 1;

                // Fix absolute imports starting with '/' (convert to relative path)
                fileContent = fileContent.replace(
                    /from\s+['"]\/([^'"]+)['"]/g,
                    (match, importPath) => {
                        // Build relative path based on depth
                        const relativePath = fileDepth === 0 ? './' : '../'.repeat(fileDepth);
                        return `from '${relativePath}${importPath}'`;
                    }
                );

                vFiles.set(newFileName, fileContent);
            }
        }
    }

    return Array.from(vFiles, ([file, data]) => ({ file, data }));
}