import { useRef, useEffect } from 'react';
import * as d3 from 'd3';
import { useStore } from '../../store';
import type { GraphNode, GraphEdge, GraphData } from '../../types';

export function ComparisonGraph() {
  const leftRef = useRef<SVGSVGElement>(null);
  const rightRef = useRef<SVGSVGElement>(null);
  const { graphData, filteredGraphData, comparisonData, selectNode, selectedNode } = useStore();

  useEffect(() => {
    if (!leftRef.current || !rightRef.current) return;
    if (!graphData || !filteredGraphData) return;

    renderGraph(leftRef.current, graphData, 'original', selectNode, selectedNode);
    renderGraph(rightRef.current, filteredGraphData, 'filtered', selectNode, selectedNode);

    return () => {
      d3.select(leftRef.current).selectAll('*').remove();
      d3.select(rightRef.current).selectAll('*').remove();
    };
  }, [graphData, filteredGraphData, selectNode, selectedNode]);

  return (
    <div className="w-full h-full flex">
      <div className="flex-1 relative border-r border-slate-700">
        <svg ref={leftRef} className="w-full h-full bg-slate-900" />
        <div className="absolute top-3 left-3 text-xs text-red-400 bg-slate-800/80 px-2 py-1 rounded">
          Original — {graphData?.metadata.node_count || 0} nodes, {graphData?.metadata.edge_count || 0} edges
        </div>
      </div>
      <div className="flex-1 relative">
        <svg ref={rightRef} className="w-full h-full bg-slate-900" />
        <div className="absolute top-3 left-3 text-xs text-emerald-400 bg-slate-800/80 px-2 py-1 rounded">
          Filtered — {filteredGraphData?.metadata.node_count || 0} nodes, {filteredGraphData?.metadata.edge_count || 0} edges
        </div>
        {comparisonData && (
          <div className="absolute top-3 right-3 text-xs text-slate-300 bg-slate-800/80 px-2 py-1 rounded">
            Removed: {comparisonData.removed_nodes} nodes, {comparisonData.removed_edges} edges
          </div>
        )}
      </div>
    </div>
  );
}

function renderGraph(
  svgEl: SVGSVGElement,
  data: GraphData,
  mode: 'original' | 'filtered',
  selectNode: (id: string | null) => void,
  selectedNode: string | null,
) {
  const svg = d3.select(svgEl);
  svg.selectAll('*').remove();

  if (!data || data.nodes.length === 0) return;

  const width = svgEl.clientWidth;
  const height = svgEl.clientHeight;

  const g = svg.append('g');

  const zoom = d3.zoom<SVGSVGElement, unknown>()
    .scaleExtent([0.2, 5])
    .on('zoom', (event) => { g.attr('transform', event.transform); });
  svg.call(zoom);

  const nodes: GraphNode[] = data.nodes.map((n) => ({ ...n }));
  const edges: GraphEdge[] = data.edges.map((e) => ({ ...e }));

  const maxPagerank = Math.max(...nodes.map((n) => n.pagerank), 0.001);
  const nodeRadius = (d: GraphNode) => 3 + (d.pagerank / maxPagerank) * 12;

  const isFiltered = mode === 'filtered';

  const simulation = d3.forceSimulation(nodes)
    .force('link', d3.forceLink<GraphNode, GraphEdge>(edges).id((d) => d.id).distance(60))
    .force('charge', d3.forceManyBody().strength(-80))
    .force('center', d3.forceCenter(width / 2, height / 2))
    .force('collide', d3.forceCollide<GraphNode>().radius((d) => nodeRadius(d) + 2));

  const link = g.append('g')
    .selectAll('line')
    .data(edges)
    .join('line')
    .attr('stroke', (d) => {
      if (isFiltered) return '#10b981';
      return d.is_anomalous ? '#ef4444' : '#475569';
    })
    .attr('stroke-width', (d) => Math.min(Math.sqrt(d.weight), 3))
    .attr('stroke-dasharray', (d) => {
      if (isFiltered) return 'none';
      return d.is_anomalous ? '3,2' : 'none';
    })
    .attr('opacity', 0.6);

  const node = g.append('g')
    .selectAll<SVGCircleElement, GraphNode>('circle')
    .data(nodes)
    .join('circle')
    .attr('r', nodeRadius)
    .attr('fill', (d) => {
      if (isFiltered) {
        if (d.is_key_node) return '#f59e0b';
        return '#10b981';
      }
      if (d.is_key_node) return '#f59e0b';
      if (d.is_anomalous) return '#ef4444';
      return '#6366f1';
    })
    .attr('stroke', (d) => {
      if (isFiltered) return '#064e3b';
      return d.is_anomalous ? '#ef4444' : '#1e293b';
    })
    .attr('stroke-width', (d) => d.is_anomalous && !isFiltered ? 2 : 1)
    .attr('cursor', 'pointer')
    .on('click', (_, d) => {
      selectNode(d.id === selectedNode ? null : d.id);
    });

  node.append('title').text((d) => `${d.id}\nDegree: ${d.degree}`);

  simulation.on('tick', () => {
    link
      .attr('x1', (d) => (d.source as GraphNode).x!)
      .attr('y1', (d) => (d.source as GraphNode).y!)
      .attr('x2', (d) => (d.target as GraphNode).x!)
      .attr('y2', (d) => (d.target as GraphNode).y!);
    node
      .attr('cx', (d) => d.x!)
      .attr('cy', (d) => d.y!);
  });
}
