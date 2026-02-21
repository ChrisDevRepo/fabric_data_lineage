/**
 * DataLineageHelpPanel
 *
 * Help panel component for the Data Lineage item.
 * Opened via Fabric's panel.open() API from the Ribbon.
 *
 * Flat card-based layout — all content visible without clicking.
 */

import React from 'react';
import { useTranslation } from 'react-i18next';
import {
  Button,
  Link,
  Text,
  Tooltip,
  makeStyles,
  tokens,
} from '@fluentui/react-components';
import {
  ChartMultiple24Regular,
  ArrowMove24Regular,
  Search24Regular,
  Filter24Regular,
  ArrowDownload24Regular,
  ArrowRight24Regular,
  Code24Regular,
  Dismiss24Regular,
  Settings24Regular,
  PlugConnected24Regular,
  DataTreemap24Regular,
} from '@fluentui/react-icons';
import { PageProps } from '../../App';
import { callPanelClose } from '../../controller/PanelController';

const useStyles = makeStyles({
  container: {
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
    backgroundColor: tokens.colorNeutralBackground1,
  },
  header: {
    padding: tokens.spacingVerticalL,
    paddingBottom: tokens.spacingVerticalM,
    borderBottom: `1px solid ${tokens.colorNeutralStroke2}`,
    flexShrink: 0,
  },
  headerTop: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: tokens.spacingVerticalS,
  },
  logo: {
    display: 'flex',
    alignItems: 'center',
    gap: tokens.spacingHorizontalM,
  },
  logoIcon: {
    width: '40px',
    height: '40px',
    borderRadius: tokens.borderRadiusMedium,
    backgroundColor: tokens.colorBrandBackground,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: tokens.colorNeutralForegroundOnBrand,
    flexShrink: 0,
  },
  headerText: {
    display: 'flex',
    flexDirection: 'column',
    gap: '2px',
  },
  title: {
    fontSize: tokens.fontSizeBase500,
    fontWeight: tokens.fontWeightSemibold,
    color: tokens.colorNeutralForeground1,
    lineHeight: tokens.lineHeightBase500,
  },
  subtitle: {
    fontSize: tokens.fontSizeBase200,
    color: tokens.colorNeutralForeground3,
    fontStyle: 'italic',
  },
  content: {
    flex: 1,
    overflowY: 'auto',
    padding: tokens.spacingVerticalL,
  },
  sectionTitle: {
    fontSize: tokens.fontSizeBase200,
    fontWeight: tokens.fontWeightSemibold,
    color: tokens.colorNeutralForeground3,
    textTransform: 'uppercase' as const,
    letterSpacing: '0.5px',
    marginBottom: tokens.spacingVerticalM,
    display: 'block',
  },
  grid: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: tokens.spacingHorizontalS,
  },
  card: {
    display: 'flex',
    gap: tokens.spacingHorizontalS,
    padding: tokens.spacingVerticalS,
    borderRadius: tokens.borderRadiusMedium,
    backgroundColor: tokens.colorNeutralBackground2,
    alignItems: 'flex-start',
  },
  cardIcon: {
    width: '28px',
    height: '28px',
    borderRadius: tokens.borderRadiusCircular,
    backgroundColor: tokens.colorNeutralBackground4,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    color: tokens.colorBrandForeground1,
    marginTop: '2px',
    '> svg': {
      width: '16px',
      height: '16px',
    },
  },
  cardBody: {
    display: 'flex',
    flexDirection: 'column',
    gap: '2px',
    minWidth: 0,
  },
  cardTitle: {
    fontSize: tokens.fontSizeBase200,
    fontWeight: tokens.fontWeightSemibold,
    color: tokens.colorNeutralForeground1,
    lineHeight: tokens.lineHeightBase200,
  },
  cardContent: {
    fontSize: tokens.fontSizeBase100,
    color: tokens.colorNeutralForeground3,
    lineHeight: tokens.lineHeightBase200,
  },
  footer: {
    padding: tokens.spacingVerticalM,
    borderTop: `1px solid ${tokens.colorNeutralStroke2}`,
    backgroundColor: tokens.colorNeutralBackground2,
    flexShrink: 0,
  },
  footerContent: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  footerLeft: {
    display: 'flex',
    flexDirection: 'column',
    gap: '2px',
  },
  footerRow: {
    display: 'flex',
    alignItems: 'center',
    gap: tokens.spacingHorizontalXS,
    fontSize: tokens.fontSizeBase200,
    color: tokens.colorNeutralForeground3,
  },
});

interface DataLineageHelpPanelProps extends PageProps {}

export function DataLineageHelpPanel({ workloadClient }: DataLineageHelpPanelProps) {
  const { t } = useTranslation();
  const styles = useStyles();

  const handleClose = async () => {
    await callPanelClose(workloadClient);
  };

  const features = [
    { icon: <ChartMultiple24Regular />, title: t('Help_Visualize_Title'), content: t('Help_Visualize_Content') },
    { icon: <ArrowMove24Regular />, title: t('Help_Navigate_Title'), content: t('Help_Navigate_Content') },
    { icon: <Search24Regular />, title: t('Help_Search_Title'), content: t('Help_Search_Content') },
    { icon: <Filter24Regular />, title: t('Help_Filter_Title'), content: t('Help_Filter_Content') },
    { icon: <ArrowRight24Regular />, title: t('Help_Trace_Title'), content: t('Help_Trace_Content') },
    { icon: <Settings24Regular />, title: t('Help_Config_Title'), content: t('Help_Config_Content') },
    { icon: <PlugConnected24Regular />, title: t('Help_DataSource_Title'), content: t('Help_DataSource_Content') },
    { icon: <ArrowDownload24Regular />, title: t('Help_Export_Title'), content: t('Help_Export_Content') },
    { icon: <DataTreemap24Regular />, title: t('Help_Analysis_Title'), content: t('Help_Analysis_Content') },
    { icon: <Code24Regular />, title: t('Help_Developer_Title'), content: t('Help_Developer_Content') },
  ];

  return (
    <div className={styles.container}>
      {/* Header */}
      <div className={styles.header}>
        <div className={styles.headerTop}>
          <div className={styles.logo}>
            <div className={styles.logoIcon}>
              <ChartMultiple24Regular />
            </div>
            <div className={styles.headerText}>
              <Text className={styles.title}>{t('Help_Title')}</Text>
              <Text className={styles.subtitle}>{t('Help_Subtitle')}</Text>
            </div>
          </div>
          <Tooltip content={t('Close')} relationship="label">
            <Button
              appearance="subtle"
              icon={<Dismiss24Regular />}
              onClick={handleClose}
              aria-label={t('Close')}
            />
          </Tooltip>
        </div>
      </div>

      {/* Content */}
      <div className={styles.content}>
        <Text className={styles.sectionTitle}>{t('Help_Features')}</Text>
        <div className={styles.grid}>
          {features.map((feature, index) => (
            <div key={index} className={styles.card}>
              <div className={styles.cardIcon}>{feature.icon}</div>
              <div className={styles.cardBody}>
                <Text className={styles.cardTitle}>{feature.title}</Text>
                <Text className={styles.cardContent}>{feature.content}</Text>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Footer */}
      <div className={styles.footer}>
        <div className={styles.footerContent}>
          <div className={styles.footerLeft}>
            <div className={styles.footerRow}>
              <Text>{t('Help_CreatedBy')}</Text>
              <Link
                href="https://at.linkedin.com/in/christian-wagner-11aa8614b"
                target="_blank"
                rel="noopener noreferrer"
              >
                Christian Wagner
              </Link>
            </div>
            <Text size={100} style={{ color: tokens.colorNeutralForeground4 }}>
              {t('Help_BuiltWith')} Claude Code
            </Text>
          </div>
          <Button appearance="primary" onClick={handleClose}>
            {t('Help_GotIt')}
          </Button>
        </div>
      </div>
    </div>
  );
}
