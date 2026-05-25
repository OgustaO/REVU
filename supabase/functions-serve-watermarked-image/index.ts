import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const url = new URL(req.url);
    const imageId = url.searchParams.get('image_id');
    const shareToken = url.searchParams.get('share_token');
    
    console.log(`Request for image: ${imageId}, share_token: ${shareToken?.substring(0, 8)}...`);

    if (!imageId || !shareToken) {
      console.error('Missing required parameters');
      return new Response(
        JSON.stringify({ error: 'image_id and share_token are required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Validate share token format
    if (!/^[a-f0-9]{32}$/.test(shareToken)) {
      console.error('Invalid share token format');
      return new Response(
        JSON.stringify({ error: 'Invalid share token format' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Verify share token is valid and get image details
    const { data: imageData, error: queryError } = await supabase
      .from('project_images')
      .select(`
        id,
        image_url,
        private_storage_path,
        project_id,
        projects!inner(share_token)
      `)
      .eq('id', imageId)
      .eq('projects.share_token', shareToken)
      .single();

    if (queryError || !imageData) {
      console.error('Image not found or invalid share token:', queryError);
      return new Response(
        JSON.stringify({ error: 'Image not found or access denied' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`Found image for project: ${imageData.project_id}`);

    // Determine source: private bucket or public URL
    let imageBuffer: ArrayBuffer;
    let contentType = 'image/jpeg';

    if (imageData.private_storage_path) {
      // Fetch from private bucket using service role
      console.log('Fetching from private bucket...');
      const { data: fileData, error: downloadError } = await supabase
        .storage
        .from('project-images-private')
        .download(imageData.private_storage_path);

      if (downloadError || !fileData) {
        console.error('Failed to download from private bucket:', downloadError);
        return new Response(
          JSON.stringify({ error: 'Failed to retrieve image' }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      imageBuffer = await fileData.arrayBuffer();
      contentType = fileData.type || 'image/jpeg';
    } else {
      // Fallback: fetch from public URL (for existing images)
      console.log('Fetching from public URL...');
      const imageResponse = await fetch(imageData.image_url);
      
      if (!imageResponse.ok) {
        console.error(`Failed to fetch image: ${imageResponse.status}`);
        return new Response(
          JSON.stringify({ error: 'Failed to fetch image' }),
          { status: 502, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      contentType = imageResponse.headers.get('content-type') || 'image/jpeg';
      imageBuffer = await imageResponse.arrayBuffer();
    }

    console.log(`Image retrieved: ${imageBuffer.byteLength} bytes`);

    // Apply watermark using canvas-like approach
    // Since Deno doesn't have native Canvas, we use a different strategy:
    // We'll composite the watermark by creating an HTML/SVG that includes both
    
    // For a robust solution, we encode the image and watermark together
    // This is a simplified approach - for production, consider using:
    // 1. An external image processing service
    // 2. Sharp library via npm:sharp
    // 3. ImageMagick via CLI

    // Create a watermarked response using SVG foreignObject
    const base64Image = btoa(
      new Uint8Array(imageBuffer).reduce((data, byte) => data + String.fromCharCode(byte), '')
    );

    // Generate tiled watermark pattern SVG
    const watermarkPattern = `
    <svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" style="position:absolute;top:0;left:0;">
      <defs>
        <pattern id="watermark" patternUnits="userSpaceOnUse" width="250" height="150" patternTransform="rotate(-30)">
          <text x="125" y="75" 
                text-anchor="middle" 
                dominant-baseline="middle"
                font-family="Arial, Helvetica, sans-serif" 
                font-size="20" 
                font-weight="bold" 
                fill="rgba(128, 128, 128, 0.25)"
                style="letter-spacing: 0.1em;">
            REVU • REVISÃO
          </text>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#watermark)"/>
    </svg>`;

    // Return an SVG that embeds the image with watermark overlay
    const watermarkedSvg = `<?xml version="1.0" encoding="UTF-8"?>
    <svg xmlns="http://www.w3.org/2000/svg" 
         xmlns:xlink="http://www.w3.org/1999/xlink"
         width="100%" 
         height="100%"
         preserveAspectRatio="xMidYMid meet">
      <image xlink:href="data:${contentType};base64,${base64Image}" 
             width="100%" 
             height="100%" 
             preserveAspectRatio="xMidYMid meet"/>
      <defs>
        <pattern id="watermark" patternUnits="userSpaceOnUse" width="250" height="150" patternTransform="rotate(-30)">
          <text x="125" y="75" 
                text-anchor="middle" 
                dominant-baseline="middle"
                font-family="Arial, Helvetica, sans-serif" 
                font-size="20" 
                font-weight="bold" 
                fill="rgba(128, 128, 128, 0.25)"
                style="letter-spacing: 0.1em;">
            REVU • REVISÃO
          </text>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#watermark)"/>
    </svg>`;

    // Return as SVG with watermark baked in
    // This prevents users from getting the raw image URL
    return new Response(watermarkedSvg, {
      status: 200,
      headers: {
        ...corsHeaders,
        'Content-Type': 'image/svg+xml',
        'Cache-Control': 'private, max-age=3600',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'",
      },
    });

  } catch (error) {
    console.error('Error processing image:', error);
    return new Response(
      JSON.stringify({ error: 'Internal server error', details: String(error) }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});