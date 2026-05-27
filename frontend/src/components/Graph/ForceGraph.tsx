import { useRef, useEffect } from 'react';
import * as d3 from 'd3';
import { useStore } from '../../store';
import type { GraphNode, GraphEdge } from '../../types';

export function ForceGraph() {
  const svgRef = useRef<SVGSVGElement>(null);
  const simulationRef = useRef<d3.Simulation<GraphNode, GraphEdge> | null>(null);
  const {
    graphData, filteredGraphData, viewMode, selectedNode, selectNode,
    timelineFrames, filteredTimelineFrames, currentFrameIndex, isPlaying,
    highlightedAnomalyId, anomalies,
  } = useStore();

  const activeGraphData = viewMode === 'filtered' ? filteredGraphData : graphData;
  const activeTimeline = viewMode === 'filtered' ? filteredTimelineFrames : timelineFrames;

  useEffect(() => {
    if (!svgRef.current || !activeGraphData || activeGraphData.nodes.length === 0) return;

    const svg = d3.select(svgRef.current);
    const width = svgRef.current.clientWidth;
    const height = svgRef.current.clientHeight;

    svg.selectAll('*').remove();

    const g = svg.append('g');

    const zoom = d3.zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.2, 5])
      .on('zoom', (event) => {
        g.attr('transform', event.transform);
      });
    svg.call(zoom);

    const nodes: GraphNode[] = activeGraphData.nodes.map((n) => ({ ...n }));
    const edges: GraphEdge[] = activeGraphData.edges.map((e) => ({ ...e }));

    const maxPagerank = Math.max(...nodes.map((n) => n.pagerank), 0.001);
    const nodeRadius = (d: GraphNode) => 4 + (d.pagerank / maxPagerank) * 16;

    const simulation = d3.forceSimulation(nodes)
      .force('link', d3.forceLink<GraphNode, GraphEdge>(edges)
        .id((d) => d.id)
        .distance(80))
      .force('charge', d3.forceManyBody().strength(-120))
      .force('center', d3.forceCenter(width / 2, height / 2))
      .force('collide', d3.forceCollide<GraphNode>().radius((d) => nodeRadius(d) + 3));

    simulationRef.current = simulation;

    const isFiltered = viewMode === 'filtered';

    const link = g.append('g')
      .selectAll('line')
      .data(edges)
      .join('line')
      .attr('stroke', (d) => {
        if (isFiltered) return '#10b981';
        return d.is_anomalous ? '#ef4444' : '#475569';
      })
      .attr('stroke-width', (d) => Math.min(Math.sqrt(d.weight) * 1.5, 5))
      .attr('stroke-dasharray', (d) => {
        if (isFiltered) return 'none';
        return d.is_anomalous ? '4,2' : 'none';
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
      .attr('stroke-width', (d) => d.is_anomalous && !isFiltered ? 2.5 : 1.5)
      .attr('cursor', 'pointer')
      .on('click', (_, d) => {
        selectNode(d.id === selectedNode ? null : d.id);
      })
      .call(d3.drag<SVGCircleElement, GraphNode>()
        .on('start', (event, d) => {
          if (!event.active) simulation.alphaTarget(0.3).restart();
          d.fx = d.x;
          d.fy = d.y;
        })
        .on('drag', (event, d) => {
          d.fx = event.x;
          d.fy = event.y;
        })
        .on('end', (event, d) => {
          if (!event.active) simulation.alphaTarget(0);
          d.fx = null;
          d.fy = null;
        }));

    const labels = g.append('g')
      .selectAll('text')
      .data(nodes.filter((n) => n.is_key_node))
      .join('text')
      .attr('font-size', 9)
      .attr('fill', '#94a3b8')
      .attr('text-anchor', 'middle')
      .attr('dy', (d) => -nodeRadius(d) - 4)
      .text((d) => d.id);

    node.append('title').text((d) => `${d.id}\nDegree: ${d.degree}\nPageRank: ${d.pagerank.toFixed(4)}`);

    simulation.on('tick', () => {
      link
        .attr('x1', (d) => (d.source as GraphNode).x!)
        .attr('y1', (d) => (d.source as GraphNode).y!)
        .attr('x2', (d) => (d.target as GraphNode).x!)
        .attr('y2', (d) => (d.target as GraphNode).y!);

      node
        .attr('cx', (d) => d.x!)
        .attr('cy', (d) => d.y!);

      labels
        .attr('x', (d) => d.x!)
        .attr('y', (d) => d.y!);
    });

    return () => { simulation.stop(); };
  }, [activeGraphData, viewMode, selectNode, selectedNode]);

  useEffect(() => {
    if (!svgRef.current || !activeGraphData) return;
    const svg = d3.select(svgRef.current);

    if (activeTimeline.length > 0 && isPlaying) {
      const frame = activeTimeline[currentFrameIndex];
      if (!frame) return;
      const activeSet = new Set(frame.active_nodes);
      const activeEdgeSet = new Set(
        frame.active_edges.map((e) => `${e.source}-${e.target}`)
      );

      svg.selectAll('circle')
        .attr('opacity', (d: any) => activeSet.has(d.id) ? 1 : 0.1);
      svg.selectAll('line')
        .attr('opacity', (d: any) => {
          const src = typeof d.source === 'string' ? d.source : d.source.id;
          const tgt = typeof d.target === 'string' ? d.target : d.target.id;
          return activeEdgeSet.has(`${src}-${tgt}`) ? 0.8 : 0.05;
        });
    } else {
      svg.selectAll('circle').attr('opacity', 1);
      svg.selectAll('line').attr('opacity', 0.6);
    }
  }, [activeTimeline, currentFrameIndex, isPlaying, activeGraphData]);

  useEffect(() => {
    if (!svgRef.current || !highlightedAnomalyId) return;
    const anomaly = anomalies.find((a) => a.id === highlightedAnomalyId);
    if (!anomaly) return;
    const involvedSet = new Set(anomaly.involved_users);
    const svg = d3.select(svgRef.current);

    svg.selectAll('circle')
      .attr('opacity', (d: any) => involvedSet.has(d.id) ? 1 : 0.2)
      .attr('stroke-width', (d: any) => involvedSet.has(d.id) ? 4 : 1.5);

    return () => {
      svg.selectAll('circle')
        .attr('opacity', 1)
        .attr('stroke-width', (d: any) => d.is_anomalous ? 2.5 : 1.5);
    };
  }, [highlightedAnomalyId, anomalies]);

  const modeLabel = viewMode === 'filtered' ? 'Filtered (Clean)' : 'Original';
  const modeColor = viewMode === 'filtered' ? 'text-emerald-400' : 'text-slate-400';

  return (
    <div className="w-full h-full relative">
      <svg ref={svgRef} className="w-full h-full bg-slate-900" />
      <div className={`absolute top-3 left-3 text-xs ${modeColor} bg-slate-800/80 px-2 py-1 rounded`}>
        {modeLabel} — {activeGraphData?.metadata.node_count || 0} nodes, {activeGraphData?.metadata.edge_count || 0} edges
      </div>
    </div>
  );
}
